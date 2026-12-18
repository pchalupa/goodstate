import { readFile } from "node:fs/promises";

import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { Store } from "@goodstate/store";
import type { Page } from "@playwright/test";
import { signUp } from "example-react/e2e-fixtures";
import { schema } from "example-schema";

import { assertVerdicts, matches, runFunctional } from "../harness/scenario/functional.ts";
import { readWithoutGoodstate } from "../harness/scenario/plain-json.ts";
import { createStartingState, ticketTitle } from "../harness/scenario/starting-state.ts";
import {
	changePriority,
	createTickets,
	deleteTicket,
	editGapMs,
	openPair,
	pause,
	renameTicket,
	settle,
	showsStartingTicket,
} from "../harness/scenario/sync-helpers.ts";
import { expect, type Remote, test } from "../playwright/fixtures.ts";
import { expected } from "../protocol/expectations.ts";

const scenarioTimeoutMs = 60_000;
const otherOrigin = "http://localhost:3102";
const exportedTitle = "Edited offline before export";

/** A ticket with its id, as the export and import scenarios compare it. */
interface BoardTicket {
	id: string;
	title: string;
	status: string;
	priority: string;
}

/** A board and its tickets as a page's store holds them. */
interface BoardView {
	name: string;
	tickets: BoardTicket[];
}

/** One device's boards in the shape the expected values use, plus the checks on duplicates. */
interface DeviceView {
	boardName: string | null;
	boardCount: number;
	tickets: Array<Omit<BoardTicket, "id">>;
	ids: string[];
	duplicateIds: number;
}

const boardsSource = `(() => {
	const store = window.goodstate;
	if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
	return store.query((state) =>
		state.boards.map((board) => ({
			name: board.name,
			tickets: board.tickets.map((ticket) => ({ id: ticket.id, title: ticket.title, status: ticket.status, priority: ticket.priority })),
		})),
	);
})()`;

/** Reduces a page's boards to the view the scenarios compare; tickets are sorted by title. */
async function viewOf(page: Page): Promise<DeviceView> {
	const boards = await page.evaluate<BoardView[]>(boardsSource);
	const tickets = boards
		.flatMap((board) => board.tickets)
		.toSorted((left, right) => left.title.localeCompare(right.title));
	const ids = tickets.map(({ id }) => id);

	return {
		boardName: boards.at(0)?.name ?? null,
		boardCount: boards.length,
		tickets: tickets.map(({ title, status, priority }) => ({ title, status, priority })),
		ids,
		duplicateIds: ids.length - new Set(ids).size,
	};
}

/** Opens the profile page from the header, which works offline. */
async function openProfile(page: Page): Promise<void> {
	await page.getByRole("link", { name: "Jan Novak" }).click();
	await expect(page.getByRole("button", { name: "Export copy" })).toBeVisible();
}

/** An exported file: its name and its text. */
interface ExportedCopy {
	filename: string;
	text: string;
}

/** Exports a copy from the profile page the device shows. */
async function exportCopy(page: Page): Promise<ExportedCopy> {
	const [download] = await Promise.all([
		page.waitForEvent("download"),
		page.getByRole("button", { name: "Export copy" }).click(),
	]);

	return { filename: download.suggestedFilename(), text: await readFile(await download.path(), "utf8") };
}

/** Imports a copy through the profile page's file chooser and waits for the confirmation. */
async function importCopy(page: Page, copy: ExportedCopy): Promise<void> {
	const [chooser] = await Promise.all([
		page.waitForEvent("filechooser"),
		page.getByRole("button", { name: "Import copy" }).click(),
	]);

	await chooser.setFiles({ name: copy.filename, mimeType: "application/json", buffer: Buffer.from(copy.text) });
	await expect(page.getByRole("status")).toHaveText("Copy imported and merged.");
}

/** Returns the value as a plain object, or null. */
function recordOf(value: unknown): Record<string, unknown> | null {
	let record: Record<string, unknown> | null = null;

	if (isPlainObject(value)) record = value;

	return record;
}

/** Decodes an exported file in Node with a fresh store and returns its tickets. */
function decodeTickets(text: string): Array<Omit<BoardTicket, "id">> {
	const content = recordOf(recordOf(JSON.parse(text))?.content);

	if (content === null) throw new Error("The exported file has no content");

	const store = new Store(schema);

	store.merge(content);

	return store.query((state) =>
		state.boards.flatMap((board) => board.tickets).map(({ title, status, priority }) => ({ title, status, priority })),
	);
}

/** Reads every ticket the sync server holds. */
function serverTickets(remote: Remote): BoardTicket[] {
	return remote.store.query((state) =>
		state.boards
			.flatMap((board) => board.tickets)
			.map(({ id, title, status, priority }) => ({ id, title, status, priority })),
	);
}

/** Returns the starting ticket among `tickets`, or null when it is absent. */
function startingTicketIn<Ticket extends { title: string }>(tickets: readonly Ticket[]): Ticket | null {
	return tickets.find(({ title }) => title === ticketTitle) ?? null;
}

test.describe("export and import", () => {
	test.setTimeout(90_000);

	test("10 exports an unsynchronized edit that reads without Goodstate", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "10" },
			async () => {
				const a = await devices.open("A");

				await createStartingState(a, remote);
				await a.setOnline(false);
				await renameTicket(a.page, ticketTitle, exportedTitle);
				await openProfile(a.page);

				const onlineAtExport = await a.page.evaluate(() => navigator.onLine);
				const copy = await exportCopy(a.page);
				const serverHadEdit = serverTickets(remote).some(({ title }) => title === exportedTitle);

				if (onlineAtExport) throw new Error("A was online at export");

				if (serverHadEdit) throw new Error("The server already held the exported title at export");

				const exportedTicket = decodeTickets(copy.text).find(({ title }) => title === exportedTitle) ?? null;
				const serverTitles = serverTickets(remote).map(({ title }) => title);
				const reading = readWithoutGoodstate(copy.text);
				const wanted = expected("10").A;
				const readable =
					reading.boardNames.some(({ value }) => value === wanted.plainValues.boardName) &&
					reading.titles.some(({ value }) => value === wanted.plainValues.ticket.title) &&
					reading.statuses.some(({ value }) => value === wanted.plainValues.ticket.status) &&
					reading.priorities.some(({ value }) => value === wanted.plainValues.ticket.priority);
				const { needsGoodstate, ...plainValues } = reading;

				return {
					observed: {
						A: {
							exportedTicket,
							filename: copy.filename,
							offlineAtExport: !onlineAtExport,
							serverHadEdit,
							serverTitles,
							plainValues,
							needsGoodstate: { patterns: wanted.needsGoodstate, found: needsGoodstate },
						},
					},
					verdicts: [
						{ name: "exportContainsEdit", pass: matches(exportedTicket, wanted.exportedTicket) },
						{ name: "readableWithoutGoodstate", pass: readable },
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});

	test("11a imports and edits without a server", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "11a" },
			async () => {
				const c = await devices.open("C", { origin: otherOrigin, signedIn: false, persistent: true });

				await c.setSyncing(false);
				await signUp(c.page);

				const a = await devices.open("A");

				await createStartingState(a, remote);

				const boardPath = new URL(a.page.url()).pathname;

				await openProfile(a.page);

				const copy = await exportCopy(a.page);

				await c.page.goto("/profile");
				await importCopy(c.page, copy);

				const afterImport = await viewOf(c.page);

				await c.page.goto(boardPath);
				await renameTicket(c.page, ticketTitle, "Edited without a server");

				const afterEdit = await viewOf(c.page);

				await pause(editGapMs);
				await c.restart();
				await c.page.goto(boardPath);
				const restored = await expect
					.poll(async () => (await viewOf(c.page)).tickets.length)
					.toBe(1)
					.then(
						() => true,
						() => false,
					);

				const afterRestart = await viewOf(c.page);
				const wanted = expected("11a").C;

				return {
					observed: {
						C: {
							afterImport,
							afterEdit,
							afterRestart,
							restored,
							serverTitles: serverTickets(remote).map(({ title }) => title),
							serverHoldsEditAfterRestart: serverTickets(remote).some(
								({ title }) => title === "Edited without a server",
							),
						},
					},
					verdicts: [
						{
							name: "complete",
							pass:
								afterImport.boardCount === 1 &&
								afterImport.ids.length === 1 &&
								matches(afterImport, wanted.afterImport),
						},
						{
							name: "editable",
							pass: afterEdit.ids.length === 1 && afterEdit.tickets.at(0)?.title === wanted.afterEdit.ticket.title,
						},
						{
							name: "survivesRestart",
							pass:
								restored &&
								afterRestart.ids.length === 1 &&
								afterRestart.tickets.at(0)?.title === wanted.afterRestart.ticket.title,
						},
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});

	test("11b merges an import with newer edits", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "11b" },
			async () => {
				const a = await devices.open("A");
				const c = await devices.open("C", { origin: otherOrigin });

				await c.setSyncing(false);

				await createStartingState(a, remote);

				const b = await devices.open("B");

				await b.page.goto(a.page.url());
				await showsStartingTicket(b);
				await a.setOnline(false);
				await createTickets(a.page, ["Only in the export"]);
				await openProfile(a.page);

				const copy = await exportCopy(a.page);

				await pause(editGapMs);
				await changePriority(b.page, "High");
				await renameTicket(b.page, ticketTitle, "Renamed on B after export");
				await c.page.goto("/profile");

				const beforeImport = await viewOf(c.page);

				if (beforeImport.boardCount > 0) {
					throw new Error(`C held ${beforeImport.boardCount} boards before the import`);
				}

				await importCopy(c.page, copy);

				const afterImport = await viewOf(c.page);

				await c.setSyncing(true);
				await c.page.reload();

				const wanted = expected("11b");
				const onBAndC = await settle(
					async () => ({ B: await viewOf(b.page), C: await viewOf(c.page) }),
					(value) => matches(value.B.tickets, wanted.B.tickets) && matches(value.C.tickets, wanted.C.tickets),
					{ proxies: [b.proxy, c.proxy] },
				);

				await a.setOnline(true);

				const onA = await settle(
					async () => viewOf(a.page),
					(value) => matches(value.tickets, wanted.A.tickets),
					{
						proxies: [a.proxy, b.proxy, c.proxy],
					},
				);
				const { B, C } = onBAndC.value;
				const A = onA.value;
				const views = [A, B, C];
				const server = serverTickets(remote);
				const serverIds = server.map(({ id }) => id).toSorted();
				const sameIds = views.every((view) => view.ids.join() === A.ids.join());
				const [only, renamed] = wanted.A.tickets;

				return {
					observed: {
						A: { ...A, timedOut: onA.timedOut },
						B: { ...B, timedOut: onBAndC.timedOut },
						C: { ...C, beforeImport, afterImport, timedOut: onBAndC.timedOut },
						server: { tickets: server, timedOut: onA.timedOut },
					},
					verdicts: [
						{
							name: "dataAppears",
							pass: matches(afterImport, wanted.C.afterImport) && afterImport.boardCount === 1,
						},
						{
							name: "newerEditsWin",
							pass: views.every((view) => view.tickets.some((ticket) => matches(ticket, renamed))),
						},
						{ name: "nothingLost", pass: views.every((view) => view.tickets.some((ticket) => matches(ticket, only))) },
						{
							name: "noDuplicates",
							pass:
								sameIds &&
								server.length === 2 &&
								serverIds.join() === A.ids.toSorted().join() &&
								views.every((view) => view.duplicateIds === 0 && view.tickets.length === 2 && view.boardCount === 1),
						},
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});

	test("11c keeps a deletion that an earlier backup still holds", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "11c" },
			async () => {
				const { a, b, board } = await openPair(devices, remote);

				await openProfile(a.page);

				const copy = await exportCopy(a.page);
				const exportedTicket = startingTicketIn(decodeTickets(copy.text));

				await a.page.goto(board);
				await deleteTicket(a.page);

				const deletionSynced = await settle(
					async () => ({ B: await viewOf(b.page), server: serverTickets(remote) }),
					(value) => startingTicketIn(value.B.tickets) === null && startingTicketIn(value.server) === null,
					{ proxies: [a.proxy, b.proxy] },
				);

				if (deletionSynced.timedOut) throw new Error("The deletion didn't reach B and the server before the import");

				const beforeImport = await viewOf(a.page);

				await openProfile(a.page);
				await importCopy(a.page, copy);

				const afterImport = await viewOf(a.page);
				const settled = await settle(
					async () => ({ A: await viewOf(a.page), B: await viewOf(b.page), server: serverTickets(remote) }),
					(value) =>
						startingTicketIn(value.A.tickets) === null &&
						startingTicketIn(value.B.tickets) === null &&
						startingTicketIn(value.server) === null,
					{ proxies: [a.proxy, b.proxy] },
				);
				const { A, B, server } = settled.value;
				const wanted = expected("11c");
				const keptOnA = [afterImport, A].every(
					(view) =>
						view.boardCount === 1 &&
						view.boardName === wanted.A.afterImport.boardName &&
						startingTicketIn(view.tickets) === wanted.A.afterImport.ticket,
				);

				return {
					observed: {
						A: {
							exportedTicket,
							filename: copy.filename,
							beforeImport,
							afterImport: { ...afterImport, ticket: startingTicketIn(afterImport.tickets) },
							settled: { ...A, ticket: startingTicketIn(A.tickets) },
							timedOut: settled.timedOut,
						},
						B: { ...B, ticket: startingTicketIn(B.tickets), timedOut: settled.timedOut },
						server: { tickets: server, ticket: startingTicketIn(server), timedOut: settled.timedOut },
					},
					verdicts: [
						{ name: "backupHoldsTicket", pass: matches(exportedTicket, wanted.A.exportedTicket) },
						{ name: "deletionSurvivesOnA", pass: keptOnA },
						{ name: "deletionSurvivesOnB", pass: startingTicketIn(B.tickets) === wanted.B.ticket },
						{ name: "deletionSurvivesOnServer", pass: startingTicketIn(server) === wanted.server.ticket },
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});
});
