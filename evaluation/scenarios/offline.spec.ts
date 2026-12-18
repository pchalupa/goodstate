import { assertVerdicts, matches, runFunctional } from "../harness/scenario/functional.ts";
import {
	cardColumns,
	cardPriorities,
	createStartingState,
	dragTicketTo,
	openFromServiceWorker,
	readCards,
	readTicketOnPage,
	waitForServiceWorkerControl,
	waitForStored,
} from "../harness/scenario/starting-state.ts";
import { changePriority } from "../harness/scenario/sync-helpers.ts";
import { expect, test } from "../playwright/fixtures.ts";
import { expected } from "../protocol/expectations.ts";

const settleTimeoutMs = 15_000;

test.describe("offline operation", () => {
	test("2a edits offline, then reopens offline in a new tab", async ({ devices, remote, writer }) => {
		const record = await runFunctional(writer, { scenario: "2a" }, async () => {
			const wanted = expected("2a").A;
			const afterEdit = wanted.afterEdit;
			const a = await devices.open("A");

			await createStartingState(a, remote);

			const board = a.page.url();

			await waitForServiceWorkerControl(a.page);
			await a.setOnline(false);
			await dragTicketTo(a.page, "In progress");
			await expect
				.poll(() => readTicketOnPage(a.page), { timeout: settleTimeoutMs })
				.toMatchObject({ status: "in-progress" });
			await expect
				.poll(async () => cardColumns(await readCards(a.page)), { timeout: settleTimeoutMs })
				.toStrictEqual(cardColumns(afterEdit.cards))
				.catch(() => undefined);

			const movedTicket = await readTicketOnPage(a.page);
			const movedCards = await readCards(a.page);

			await changePriority(a.page, "High");
			await expect
				.poll(async () => ({ ticket: await readTicketOnPage(a.page), cards: await readCards(a.page) }), {
					timeout: settleTimeoutMs,
				})
				.toMatchObject(afterEdit)
				.catch(() => undefined);

			const editedTicket = await readTicketOnPage(a.page);
			const editedCards = await readCards(a.page);

			await waitForStored(a.page, "in-progress");
			await a.page.close();

			const page = await a.context.newPage();
			const appLoaded = await openFromServiceWorker(page, board);
			const readReopened = async () => ({
				ticket: await readTicketOnPage(page).catch(() => null),
				cards: await readCards(page).catch(() => []),
			});

			await expect
				.poll(readReopened, { timeout: settleTimeoutMs })
				.toMatchObject(wanted.afterReopen)
				.catch(() => undefined);

			const reopened = await readReopened();

			return {
				observed: {
					A: {
						afterMove: { ticket: movedTicket, cards: movedCards },
						afterEdit: { ticket: editedTicket, cards: editedCards },
						appLoaded,
						afterReopen: reopened,
					},
				},
				verdicts: [
					{
						name: "movedOffline",
						pass:
							matches(movedTicket, { title: afterEdit.ticket.title, status: afterEdit.ticket.status }) &&
							matches(cardColumns(movedCards), cardColumns(afterEdit.cards)),
					},
					{
						name: "acceptsFurtherEdit",
						pass:
							matches(editedTicket, { priority: afterEdit.ticket.priority }) &&
							matches(cardPriorities(editedCards), cardPriorities(afterEdit.cards)),
					},
					{ name: "appLoaded", pass: appLoaded === wanted.appLoaded },
					{ name: "editRestored", pass: matches(reopened, wanted.afterReopen) },
				],
			};
		});

		assertVerdicts(record);
	});
});
