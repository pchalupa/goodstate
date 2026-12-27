import { profiles } from "../harness/network/profiles.ts";
import { assertVerdicts, matches, runFunctional } from "../harness/scenario/functional.ts";
import { createRandom } from "../harness/scenario/seed.ts";
import {
	cardColumns,
	dragTicketTo,
	openFromServiceWorker,
	readCards,
	readTicketOnPage,
	ticketTitle,
	waitForServiceWorkerControl,
	waitForStored,
} from "../harness/scenario/starting-state.ts";
import {
	changePriority,
	columnsShowingCard,
	createTickets,
	deleteTicket,
	editGapMs,
	expectOneCard,
	openPair,
	pause,
	stableRead,
	readOnlyTicket,
	readTickets,
	renameTicket,
	settle,
	settleTimeoutMs,
} from "../harness/scenario/sync-helpers.ts";
import { type Device, expect, test } from "../playwright/fixtures.ts";
import { expected } from "../protocol/expectations.ts";

const scenarioTimeoutMs = 60_000;
const disconnectCycles = 10;
const editsPerSide = 2;
const patternSeed = 20_261_216;
const settleTimeoutForCyclesMs = 45_000;
const boardCountSource = `(() => {
	const store = window.goodstate;
	if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
	return store.query((state) => state.boards.filter((board) => board.name === "Evaluation").length);
})()`;

for (const profile of profiles) {
	test.describe(`adverse cases on ${profile.name}`, () => {
		test.use({ profile });
		test.setTimeout(90_000);

		test("5a renames concurrently", async ({ devices, remote, writer }) => {
			const record = await runFunctional(
				writer,
				{ scenario: "5a", profile: profile.name },
				async () => {
					const { a, b } = await openPair(devices, remote);

					await a.setOnline(false);
					await renameTicket(b.page, ticketTitle, "Renamed on B");
					await expect.poll(() => readOnlyTicket(b.page)).toMatchObject({ title: "Renamed on B" });
					await pause(editGapMs);
					await renameTicket(a.page, ticketTitle, "Renamed on A");
					await expect.poll(() => readOnlyTicket(a.page)).toMatchObject({ title: "Renamed on A" });
					await a.setOnline(true);

					const wanted = expected("5a");
					const settled = await settle(
						async () => ({ A: await readOnlyTicket(a.page), B: await readOnlyTicket(b.page) }),
						(value) => matches(value.A, wanted.A.ticket) && matches(value.B, wanted.B.ticket),
						{ proxies: [a.proxy, b.proxy] },
					);
					const { A, B } = settled.value;

					return {
						observed: {
							A: { winner: winnerOf(A?.title), ticket: A, timedOut: settled.timedOut },
							B: { winner: winnerOf(B?.title), ticket: B, timedOut: settled.timedOut },
						},
						verdicts: [
							{
								name: "greaterTimestampWins",
								pass: matches(A, wanted.A.ticket) && matches(B, wanted.B.ticket),
							},
						],
					};
				},
				scenarioTimeoutMs,
			);

			assertVerdicts(record);
		});

		test("5b moves concurrently", async ({ devices, remote, writer }) => {
			const record = await runFunctional(
				writer,
				{ scenario: "5b", profile: profile.name },
				async () => {
					const { a, b } = await openPair(devices, remote);

					await a.setOnline(false);
					await dragTicketTo(a.page, "To do");
					await expectOneCard(a.page);
					await expect.poll(() => readTicketOnPage(a.page)).toMatchObject({ status: "todo" });
					await pause(editGapMs);
					await dragTicketTo(b.page, "Done");
					await expectOneCard(b.page);
					await expect.poll(() => readTicketOnPage(b.page)).toMatchObject({ status: "done" });
					await a.setOnline(true);

					const wanted = expected("5b");
					const settled = await settle(
						async () => ({ A: await readTicketOnPage(a.page), B: await readTicketOnPage(b.page) }),
						(value) => matches(value.A, wanted.A.ticket) && matches(value.B, wanted.B.ticket),
						{ proxies: [a.proxy, b.proxy] },
					);
					const { A, B } = settled.value;
					const columnsA = await stableRead(() => columnsShowingCard(a.page));
					const columnsB = await stableRead(() => columnsShowingCard(b.page));

					return {
						observed: {
							A: {
								winner: statusWinner(A?.status),
								ticket: A,
								columnsShowingCard: columnsA,
								timedOut: settled.timedOut,
							},
							B: {
								winner: statusWinner(B?.status),
								ticket: B,
								columnsShowingCard: columnsB,
								timedOut: settled.timedOut,
							},
						},
						verdicts: [
							{
								name: "greaterTimestampWins",
								pass: matches(A, wanted.A.ticket) && matches(B, wanted.B.ticket),
							},
							{
								name: "exactlyOneColumn",
								pass: columnsA === wanted.A.columnsShowingCard && columnsB === wanted.B.columnsShowingCard,
							},
						],
					};
				},
				scenarioTimeoutMs,
			);

			assertVerdicts(record);
		});

		test("6 deletes against an offline edit", async ({ devices, remote, writer }) => {
			const record = await runFunctional(
				writer,
				{ scenario: "6", profile: profile.name },
				async () => {
					const { a, b } = await openPair(devices, remote);

					await b.setOnline(false);
					await changePriority(b.page, "High");
					await expect.poll(() => readTicketOnPage(b.page)).toMatchObject({ priority: "high" });
					await deleteTicket(a.page);
					await b.setOnline(true);

					const wanted = expected("6");
					const read = async (device: Device) => ({
						ticket: await readTicketOnPage(device.page),
						boards: await device.page.evaluate<number>(boardCountSource),
					});
					const gone = (view: { ticket: unknown; boards: number }) =>
						view.ticket === wanted.A.ticket && view.boards === 1;
					const settled = await settle(
						async () => ({ A: await read(a), B: await read(b) }),
						(value) => gone(value.A) && gone(value.B),
						{ proxies: [a.proxy, b.proxy] },
					);
					const { A, B } = settled.value;

					return {
						observed: {
							A: { ticket: A.ticket, boards: A.boards, timedOut: settled.timedOut },
							B: { ticket: B.ticket, boards: B.boards, timedOut: settled.timedOut },
						},
						verdicts: [
							{ name: "deletedOnA", pass: gone(A) },
							{ name: "deletedOnB", pass: gone(B) },
						],
					};
				},
				scenarioTimeoutMs,
			);

			assertVerdicts(record);
		});

		test("7 survives repeated disconnects", async ({ devices, remote, writer }) => {
			test.setTimeout(420_000);

			const record = await runFunctional(
				writer,
				{ scenario: "7", profile: profile.name, seed: patternSeed },
				async () => {
					const { a, b } = await openPair(devices, remote);
					const random = createRandom(patternSeed);
					const titles: string[] = [];
					const cycles: Array<{ cycle: number; downMs: number; upMs: number }> = [];

					for (let cycle = 1; cycle <= disconnectCycles; cycle++) {
						const downMs = 500 + Math.round(random() * 4_500);
						const upMs = 500 + Math.round(random() * 4_500);
						const created = (side: string) =>
							Array.from({ length: editsPerSide }, (_, index) => `${side}-${cycle}-${index + 1}`);
						const steps: Array<{ at: number; run: () => Promise<void> }> = [
							{ at: 0, run: () => a.setSyncing(false) },
							{ at: downMs, run: () => a.setSyncing(true) },
						];

						for (const { device, side } of [
							{ device: a, side: "A" },
							{ device: b, side: "B" },
						]) {
							for (const title of created(side)) {
								steps.push({
									at: Math.round(random() * (downMs + upMs)),
									run: () => createTickets(device.page, [title]),
								});
							}
						}

						cycles.push({ cycle, downMs, upMs });
						titles.push(...created("A"), ...created("B"));

						const started = Date.now();

						for (const step of steps.toSorted((first, second) => first.at - second.at)) {
							await pause(Math.max(0, step.at - (Date.now() - started)));
							await step.run();
						}

						await pause(Math.max(0, downMs + upMs - (Date.now() - started)));
					}

					const wanted = expected("7");
					const allWanted = [ticketTitle, ...titles];
					const check = (all: Array<{ title: string }>) => {
						const counts = new Map<string, number>();

						for (const { title } of all) counts.set(title, (counts.get(title) ?? 0) + 1);

						return {
							createdTitles: titles.filter((title) => counts.has(title)).toSorted(),
							missing: allWanted.filter((title) => !counts.has(title)),
							duplicated: [...counts].filter(([, count]) => count > 1).map(([title]) => title),
							total: all.length,
						};
					};
					const exact = (value: ReturnType<typeof check>) =>
						value.missing.length === 0 && value.duplicated.length === 0 && value.total === allWanted.length;
					const settled = await settle(
						async () => ({ A: check(await readTickets(a.page)), B: check(await readTickets(b.page)) }),
						(value) => exact(value.A) && exact(value.B),
						{ proxies: [a.proxy, b.proxy], timeoutMs: settleTimeoutForCyclesMs, fullPeriod: true },
					);
					const { A, B } = settled.value;

					return {
						observed: {
							A: { ...A, eachExactlyOnce: exact(A), cycles, timedOut: settled.timedOut },
							B: { ...B, eachExactlyOnce: exact(B), timedOut: settled.timedOut },
						},
						verdicts: [
							{
								name: "everyEditExactlyOnce",
								pass:
									exact(A) &&
									exact(B) &&
									matches(A.createdTitles, wanted.A.createdTitles) &&
									matches(B.createdTitles, wanted.B.createdTitles),
							},
						],
					};
				},
				380_000,
			);

			assertVerdicts(record);
		});

		test("8 reopens offline after a browser restart, then syncs", async ({ devices, remote, writer }) => {
			const record = await runFunctional(
				writer,
				{ scenario: "8", profile: profile.name },
				async () => {
					const { a, b, board } = await openPair(devices, remote, { persistentA: true });

					await waitForServiceWorkerControl(a.page);
					await a.setOnline(false);
					await dragTicketTo(a.page, "Done");
					await expectOneCard(a.page);
					await expect.poll(() => readTicketOnPage(a.page)).toMatchObject({ status: "done" });
					await waitForStored(a.page, "done");
					await a.restart();

					const wanted = expected("8");
					const appLoaded = await openFromServiceWorker(a.page, board);

					const readA = async () => ({
						ticket: await readTicketOnPage(a.page).catch(() => null),
						cards: await readCards(a.page).catch(() => []),
					});

					await expect
						.poll(readA, { timeout: settleTimeoutMs })
						.toMatchObject(wanted.A.afterRestart)
						.catch(() => undefined);

					const restored = await readA();

					await a.setOnline(true);

					const reached = (A: Awaited<ReturnType<typeof readA>>, B: Awaited<ReturnType<typeof readA>>) =>
						matches(A.ticket, wanted.A.ticket) &&
						matches(cardColumns(A.cards), cardColumns(wanted.A.cards)) &&
						matches(B.ticket, wanted.B.ticket) &&
						matches(cardColumns(B.cards), cardColumns(wanted.B.cards));
					const settled = await settle(
						async () => ({
							A: await readA(),
							B: { ticket: await readTicketOnPage(b.page), cards: await readCards(b.page) },
						}),
						(value) => reached(value.A, value.B),
						{ proxies: [a.proxy, b.proxy] },
					);
					const { A, B } = settled.value;

					return {
						observed: {
							A: { appLoaded, afterRestart: restored, ...A, timedOut: settled.timedOut },
							B: { ...B, timedOut: settled.timedOut },
						},
						verdicts: [
							{ name: "appLoaded", pass: appLoaded === wanted.A.appLoaded },
							{ name: "editRestored", pass: matches(restored, wanted.A.afterRestart) },
							{ name: "editReachedB", pass: reached(A, B) },
						],
					};
				},
				scenarioTimeoutMs,
			);

			assertVerdicts(record);
		});

		test("9 merges edits made in two tabs", async ({ devices, remote, writer }) => {
			const record = await runFunctional(
				writer,
				{ scenario: "9", profile: profile.name },
				async () => {
					const { a, b, board } = await openPair(devices, remote);
					const a2 = await a.context.newPage();

					await a2.goto(board);
					await expect.poll(() => readTicketOnPage(a2).catch(() => null)).toMatchObject({ status: "backlog" });
					await Promise.all([dragTicketTo(a.page, "In progress"), changePriority(a2, "High")]);
					await expectOneCard(a.page);

					const wanted = expected("9");
					const settled = await settle(
						async () => ({
							A: await readTicketOnPage(a.page),
							A2: await readTicketOnPage(a2),
							B: await readTicketOnPage(b.page),
						}),
						(value) =>
							matches(value.A, wanted.A.ticket) &&
							matches(value.A2, wanted.A2.ticket) &&
							matches(value.B, wanted.B.ticket),
						{ proxies: [a.proxy, b.proxy] },
					);
					const { A, A2, B } = settled.value;

					return {
						observed: {
							A: { ticket: A, timedOut: settled.timedOut },
							A2: { ticket: A2, timedOut: settled.timedOut },
							B: { ticket: B, timedOut: settled.timedOut },
						},
						verdicts: [
							{ name: "statusOnA", pass: A?.status === wanted.A.ticket.status },
							{ name: "priorityOnA", pass: A?.priority === wanted.A.ticket.priority },
							{ name: "statusOnA2", pass: A2?.status === wanted.A2.ticket.status },
							{ name: "priorityOnA2", pass: A2?.priority === wanted.A2.ticket.priority },
							{ name: "statusOnB", pass: B?.status === wanted.B.ticket.status },
							{ name: "priorityOnB", pass: B?.priority === wanted.B.ticket.priority },
						],
					};
				},
				scenarioTimeoutMs,
			);

			assertVerdicts(record);
		});
	});
}

/** Names the side whose rename a title came from, or `null` for any other title. */
function winnerOf(title: string | undefined): "A" | "B" | null {
	let winner: "A" | "B" | null = null;

	if (title === "Renamed on A") {
		winner = "A";
	} else if (title === "Renamed on B") {
		winner = "B";
	}

	return winner;
}

/** Names the side whose move produced a status, or `null` for any other status. */
function statusWinner(status: string | undefined): "A" | "B" | null {
	let winner: "A" | "B" | null = null;

	if (status === "todo") {
		winner = "A";
	} else if (status === "done") {
		winner = "B";
	}

	return winner;
}
