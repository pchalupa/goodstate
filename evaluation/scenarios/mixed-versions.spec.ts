import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import type { Page } from "@playwright/test";
import { copyPasskeys, signIn, signUp } from "example-react/e2e-fixtures";

import { assertVerdicts, matches, runFunctional } from "../harness/scenario/functional.ts";
import { createStartingState, ticketCard, ticketTitle } from "../harness/scenario/starting-state.ts";
import { createTickets, editGapMs, pause, renameTicket, settle } from "../harness/scenario/sync-helpers.ts";
import { type Device, type DeviceOptions, expect, type Remote, test } from "../playwright/fixtures.ts";
import { expected } from "../protocol/expectations.ts";

const scenarioTimeoutMs = 60_000;
const nextOrigin = "http://localhost:3101";
const renamedOnOld = "Renamed on the old build";
const createdOnOld = "Created on the old build";
const estimate = 5;

/** A ticket as a page's store projects it, with the keys the projection lists. */
interface TicketState {
	id: string;
	title: string;
	status: string;
	priority: string;
	estimate: number | undefined;
	keys: string[];
}

/** A ticket as the server's encoded state holds it. */
interface EncodedTicket {
	id: string;
	title: string;
	status: string;
	estimate: number | null;
}

/** The old device on the current build and the new device on the next build, with their console errors. */
interface MixedPair {
	oldDevice: Device;
	newDevice: Device;
	oldErrors: string[];
	newErrors: string[];
	ticketId: string;
}

const ticketsSource = `(() => {
	const store = window.goodstate;
	if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
	return store.query((state) =>
		state.boards.flatMap((board) => board.tickets).map((ticket) => ({
			id: ticket.id,
			title: ticket.title,
			status: ticket.status,
			priority: ticket.priority,
			estimate: ticket.estimate,
			keys: Object.keys(ticket).sort(),
		})),
	);
})()`;

const encodedSource = `(() => {
	const store = window.goodstate;
	if (store === undefined) throw new Error("The page exposes no store as globalThis.goodstate");
	return JSON.stringify(store.encode());
})()`;

/** Reads the ticket with `id` on a page, or null. */
async function readTicketById(page: Page, id: string): Promise<TicketState | null> {
	const tickets = await page.evaluate<TicketState[]>(ticketsSource).catch(() => []);

	return tickets.find((ticket) => ticket.id === id) ?? null;
}

/** Reads the ticket named `title` on a page, or null. */
async function readTicketByTitle(page: Page, title: string): Promise<TicketState | null> {
	const tickets = await page.evaluate<TicketState[]>(ticketsSource).catch(() => []);

	return tickets.find((ticket) => ticket.title === title) ?? null;
}

/** Returns the value as a plain object, or null. */
function recordOf(value: unknown): Record<string, unknown> | null {
	let record: Record<string, unknown> | null = null;

	if (isPlainObject(value)) record = value;

	return record;
}

/** Returns the `data` of the register stored under `name` in an encoded map. */
function registerData(data: Record<string, unknown>, name: string): unknown {
	return recordOf(data[name])?.data;
}

/** Collects every ticket found in an encoded state. */
function encodedTicketsIn(value: unknown, found: EncodedTicket[]): EncodedTicket[] {
	const node = recordOf(value);

	if (isArray(value)) {
		for (const item of value) encodedTicketsIn(item, found);
	} else if (node) {
		const data = recordOf(node.data);

		if (data) {
			const id = registerData(data, "id");
			const title = registerData(data, "title");
			const status = registerData(data, "status");
			const hidden = registerData(data, "estimate");

			if (isString(id) && isString(title) && isString(status)) {
				let ticketEstimate: number | null = null;

				if (typeof hidden === "number") ticketEstimate = hidden;

				found.push({ id, title, status, estimate: ticketEstimate });
			}
		}

		for (const child of Object.values(node)) encodedTicketsIn(child, found);
	}

	return found;
}

/** Reads the ticket with `id` from the server's encoded state, which keeps fields its schema doesn't declare. */
function serverTicket(remote: Remote, id: string): EncodedTicket | null {
	const encoded: unknown = JSON.parse(JSON.stringify(remote.store.encode()));

	return encodedTicketsIn(encoded, []).find((ticket) => ticket.id === id) ?? null;
}

/** Returns whether the ticket with `id` in a page's encoded store holds the unknown estimate field. */
async function holdsEstimate(page: Page, id: string): Promise<boolean> {
	const encoded = await page.evaluate<string>(encodedSource).catch(() => "null");
	const tickets = encodedTicketsIn(JSON.parse(encoded), []);

	return tickets.find((ticket) => ticket.id === id)?.estimate !== null && tickets.some((ticket) => ticket.id === id);
}

/** Collects the console errors and uncaught page errors of a page. */
function collectErrors(page: Page): string[] {
	const errors: string[] = [];

	page.on("console", (message) => {
		if (message.type() === "error") errors.push(message.text());
	});
	page.on("pageerror", (error) => {
		errors.push(error.message);
	});

	return errors;
}

/** Runs `mutation` against the ticket with `id` through a page's store hook. */
async function mutateTicket(page: Page, id: string, mutation: string): Promise<void> {
	await page.evaluate(`(() => {
		window.goodstate.mutate((draft) => {
			const ticket = draft.boards.flatMap((board) => board.tickets).find((candidate) => candidate.id === ${JSON.stringify(id)});
			${mutation}
		});
	})()`);
}

/** The old build creates the starting state and the new build shows the boards list, with console errors collected from the first navigation. */
async function openMixedPair(
	devices: { open(name: "A" | "B", options?: DeviceOptions): Promise<Device> },
	remote: Remote,
): Promise<MixedPair> {
	const oldDevice = await devices.open("B", { signedIn: false });
	const oldErrors = collectErrors(oldDevice.page);

	await signUp(oldDevice.page);
	await createStartingState(oldDevice, remote);

	const newDevice = await devices.open("A", { origin: nextOrigin, signedIn: false });
	const newErrors = collectErrors(newDevice.page);

	await copyPasskeys(oldDevice.page, newDevice.page);
	await signIn(newDevice.page);
	await expect.poll(() => readTicketByTitle(newDevice.page, ticketTitle)).not.toBeNull();
	await expect.poll(() => readTicketByTitle(oldDevice.page, ticketTitle)).not.toBeNull();

	const ticket = await readTicketByTitle(oldDevice.page, ticketTitle);

	if (ticket === null) throw new Error("The old device lost the starting ticket");

	return { oldDevice, newDevice, oldErrors, newErrors, ticketId: ticket.id };
}

/** The ticket views the field-survival scenarios compare after both devices have settled. */
interface Views {
	A: TicketState | null;
	B: TicketState | null;
	server: EncodedTicket | null;
}

/** Waits until A, B and the server agree on the rename and the estimate. */
function settleViews(pair: MixedPair, remote: Remote) {
	const wanted = expected("15a");

	return settle(
		async (): Promise<Views> => ({
			A: await readTicketById(pair.newDevice.page, pair.ticketId),
			B: await readTicketById(pair.oldDevice.page, pair.ticketId),
			server: serverTicket(remote, pair.ticketId),
		}),
		(views) =>
			matches(views.A, wanted.A.ticket) &&
			matches(views.B, wanted.B.ticket) &&
			matches(views.server, wanted.server.ticket),
		{ proxies: [pair.newDevice.proxy, pair.oldDevice.proxy] },
	);
}

/** The observed values and verdicts shared by scenarios 15a and 15b. */
function fieldSurvival(scenario: "15a" | "15b", views: Views, timedOut: boolean, hiddenOnOld: boolean) {
	const wanted = expected(scenario);

	return {
		observed: {
			A: { ticket: views.A, timedOut },
			B: { ticket: views.B, hiddenEstimateKept: hiddenOnOld, timedOut },
			server: { ticket: views.server, timedOut },
		},
		verdicts: [
			{ name: "fieldSurvivesOnNew", pass: matches(views.A, { estimate: wanted.A.ticket.estimate }) },
			{ name: "fieldSurvivesOnServer", pass: matches(views.server, wanted.server.ticket) },
			{ name: "titleReachesNew", pass: matches(views.A, { title: wanted.A.ticket.title }) },
		],
	};
}

test.describe("mixed application versions", () => {
	test.setTimeout(120_000);

	test("15a the old build keeps a new field and shows nothing extra", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "15a" },
			async () => {
				const pair = await openMixedPair(devices, remote);
				const wanted = expected("15a");

				await mutateTicket(pair.newDevice.page, pair.ticketId, `ticket.estimate = ${estimate};`);
				await expect.poll(() => serverTicket(remote, pair.ticketId)?.estimate).toBe(estimate);
				await expect.poll(() => holdsEstimate(pair.oldDevice.page, pair.ticketId)).toBe(true);

				const onOld = await readTicketById(pair.oldDevice.page, pair.ticketId);
				const keys = onOld?.keys ?? [];
				const card = await ticketCard(pair.oldDevice.page)
					.innerText()
					.catch(() => null);

				await pause(editGapMs);
				await renameTicket(pair.oldDevice.page, ticketTitle, renamedOnOld);

				const settled = await settleViews(pair, remote);
				const survival = fieldSurvival(
					"15a",
					settled.value,
					settled.timedOut,
					await holdsEstimate(pair.oldDevice.page, pair.ticketId),
				);

				return {
					observed: {
						...survival.observed,
						A: { ...survival.observed.A, consoleErrors: pair.newErrors.length, errors: pair.newErrors },
						B: {
							...survival.observed.B,
							beforeRename: { ticketKeys: keys, estimate: onOld?.estimate, card },
							consoleErrors: pair.oldErrors.length,
							errors: pair.oldErrors,
						},
					},
					verdicts: [
						...survival.verdicts,
						{ name: "noExtraKeys", pass: matches(keys, wanted.B.beforeRename.ticketKeys.toSorted()) },
						{
							name: "noErrors",
							pass:
								pair.newErrors.length === wanted.A.consoleErrors && pair.oldErrors.length === wanted.B.consoleErrors,
						},
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});

	test("15b the old build edits offline", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "15b" },
			async () => {
				const pair = await openMixedPair(devices, remote);

				await pair.oldDevice.setOnline(false);
				await renameTicket(pair.oldDevice.page, ticketTitle, renamedOnOld);
				await mutateTicket(pair.newDevice.page, pair.ticketId, `ticket.estimate = ${estimate};`);
				await expect.poll(() => serverTicket(remote, pair.ticketId)?.estimate).toBe(estimate);
				await pair.oldDevice.setOnline(true);

				const settled = await settleViews(pair, remote);

				return fieldSurvival(
					"15b",
					settled.value,
					settled.timedOut,
					await holdsEstimate(pair.oldDevice.page, pair.ticketId),
				);
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});

	test("15c the new build reads an old ticket", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "15c" },
			async () => {
				const pair = await openMixedPair(devices, remote);

				await createTickets(pair.oldDevice.page, [createdOnOld]);

				const wanted = expected("15c").A;
				const settled = await settle(
					() => readTicketByTitle(pair.newDevice.page, createdOnOld),
					(ticket) => matches(ticket, wanted.ticket),
					{ proxies: [pair.newDevice.proxy, pair.oldDevice.proxy] },
				);

				return {
					observed: {
						A: {
							ticket: settled.value,
							consoleErrors: pair.newErrors.length,
							errors: pair.newErrors,
							timedOut: settled.timedOut,
						},
						B: { consoleErrors: pair.oldErrors.length, errors: pair.oldErrors },
					},
					verdicts: [
						{ name: "shownWithDefaultEstimate", pass: matches(settled.value, wanted.ticket) },
						{ name: "noErrors", pass: pair.newErrors.length === wanted.consoleErrors },
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});

	test("15e a status value the old build doesn't know", async ({ devices, remote, writer }) => {
		const record = await runFunctional(
			writer,
			{ scenario: "15e" },
			async () => {
				const pair = await openMixedPair(devices, remote);
				const { oldDevice, newDevice } = pair;
				const proxies = [newDevice.proxy, oldDevice.proxy];
				const wanted = expected("15e");

				await mutateTicket(newDevice.page, pair.ticketId, `ticket.status = "review";`);

				const reviewed = await settle(
					async () => ({
						A: await readTicketById(newDevice.page, pair.ticketId),
						B: await readTicketById(oldDevice.page, pair.ticketId),
						server: serverTicket(remote, pair.ticketId),
					}),
					(views) =>
						matches(views.A, wanted.A.afterReview.ticket) &&
						matches(views.B, wanted.B.afterReview.ticket) &&
						matches(views.server, wanted.server.afterReview.ticket),
					{ proxies },
				);
				const errorScreen = oldDevice.page.getByText("Something went wrong!");

				await errorScreen.waitFor({ state: "visible", timeout: 5_000 }).catch(() => undefined);

				const errorsAfterReview = [...pair.oldErrors];
				const boardShowsError = await errorScreen.isVisible().catch(() => false);
				const columnRegions = await oldDevice.page.getByRole("region").count();
				const cardsOnPage = await oldDevice.page
					.getByRole("link", { name: new RegExp(`#${pair.ticketId.slice(0, 4)}`) })
					.count();
				const cardInAnyColumn =
					columnRegions > 0 &&
					(await oldDevice.page
						.getByRole("region")
						.filter({ has: ticketCard(oldDevice.page) })
						.count()) > 0;
				const screenText = await oldDevice.page
					.locator("body")
					.innerText()
					.catch(() => null);
				const afterReview = {
					A: { ticket: reviewed.value.A },
					B: {
						ticket: reviewed.value.B,
						cardInAnyColumn,
						columnRegions,
						cardsOnPage,
						boardShowsError,
						consoleErrors: errorsAfterReview.length,
						errors: errorsAfterReview,
						screenText,
					},
					server: { ticket: reviewed.value.server },
					timedOut: reviewed.timedOut,
				};

				await pause(editGapMs);
				await mutateTicket(oldDevice.page, pair.ticketId, `ticket.title = ${JSON.stringify(renamedOnOld)};`);

				const renamed = await settle(
					async () => ({
						A: await readTicketById(newDevice.page, pair.ticketId),
						B: await readTicketById(oldDevice.page, pair.ticketId),
						server: serverTicket(remote, pair.ticketId),
					}),
					(views) =>
						matches(views.A, wanted.A.afterOldEdit.ticket) &&
						matches(views.B, wanted.B.afterOldEdit.ticket) &&
						matches(views.server, wanted.server.afterOldEdit.ticket),
					{ proxies },
				);

				return {
					observed: {
						A: { afterReview: afterReview.A, afterOldEdit: { ticket: renamed.value.A }, timedOut: renamed.timedOut },
						B: {
							afterReview: afterReview.B,
							afterOldEdit: { ticket: renamed.value.B },
							consoleErrorsTotal: pair.oldErrors.length,
						},
						server: { afterReview: afterReview.server, afterOldEdit: { ticket: renamed.value.server } },
					},
					verdicts: [
						{ name: "valueReachesOld", pass: matches(afterReview.B.ticket, wanted.B.afterReview.ticket) },
						{
							name: "valueSurvivesOnServer",
							pass: matches(afterReview.server.ticket, wanted.server.afterReview.ticket),
						},
						{
							name: "valueComesBack",
							pass:
								matches(renamed.value.A, wanted.A.afterOldEdit.ticket) &&
								matches(renamed.value.B, wanted.B.afterOldEdit.ticket) &&
								matches(renamed.value.server, wanted.server.afterOldEdit.ticket),
						},
						{
							name: "oldBoardFails",
							pass:
								afterReview.B.cardInAnyColumn === wanted.B.afterReview.cardInAnyColumn &&
								afterReview.B.boardShowsError === wanted.B.afterReview.boardShowsError &&
								afterReview.B.consoleErrors >= wanted.B.afterReview.consoleErrorsAtLeast,
						},
					],
				};
			},
			scenarioTimeoutMs,
		);

		assertVerdicts(record);
	});
});
