import { profiles } from "../harness/network/profiles.ts";
import { assertVerdicts, matches, runFunctional } from "../harness/scenario/functional.ts";
import {
	cardColumns,
	cardPriorities,
	dragTicketTo,
	readCards,
	readTicketOnPage,
} from "../harness/scenario/starting-state.ts";
import { changePriority, expectOneCard, openPair, settle } from "../harness/scenario/sync-helpers.ts";
import { expect, test } from "../playwright/fixtures.ts";
import { expected } from "../protocol/expectations.ts";

const scenarioTimeoutMs = 60_000;

for (const profile of profiles) {
	test.describe(`sync on ${profile.name}`, () => {
		test.use({ profile });
		test.setTimeout(90_000);

		test("3 keeps status and priority after reconnect", async ({ devices, remote, writer }) => {
			const record = await runFunctional(
				writer,
				{ scenario: "3", profile: profile.name },
				async () => {
					const { a, b } = await openPair(devices, remote);

					await a.setOnline(false);
					await dragTicketTo(a.page, "In progress");
					await expectOneCard(a.page);
					await expect.poll(() => readTicketOnPage(a.page)).toMatchObject({ status: "in-progress" });
					await changePriority(b.page, "High");
					await expect.poll(() => readTicketOnPage(b.page)).toMatchObject({ priority: "high" });
					await a.setOnline(true);

					const wanted = expected("3");
					const settled = await settle(
						async () => ({
							A: { ticket: await readTicketOnPage(a.page), cards: await readCards(a.page) },
							B: { ticket: await readTicketOnPage(b.page), cards: await readCards(b.page) },
						}),
						(value) => matches(value.A, wanted.A) && matches(value.B, wanted.B),
						{ proxies: [a.proxy, b.proxy] },
					);
					const { A, B } = settled.value;

					return {
						observed: { A: { ...A, timedOut: settled.timedOut }, B: { ...B, timedOut: settled.timedOut } },
						verdicts: [
							{
								name: "statusOnA",
								pass:
									A.ticket?.status === wanted.A.ticket.status &&
									matches(cardColumns(A.cards), cardColumns(wanted.A.cards)),
							},
							{
								name: "statusOnB",
								pass:
									B.ticket?.status === wanted.B.ticket.status &&
									matches(cardColumns(B.cards), cardColumns(wanted.B.cards)),
							},
							{
								name: "priorityOnA",
								pass:
									A.ticket?.priority === wanted.A.ticket.priority &&
									matches(cardPriorities(A.cards), cardPriorities(wanted.A.cards)),
							},
							{
								name: "priorityOnB",
								pass:
									B.ticket?.priority === wanted.B.ticket.priority &&
									matches(cardPriorities(B.cards), cardPriorities(wanted.B.cards)),
							},
						],
					};
				},
				scenarioTimeoutMs,
			);

			assertVerdicts(record);
		});
	});
}
