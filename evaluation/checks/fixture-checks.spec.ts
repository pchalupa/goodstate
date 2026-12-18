import { createBoard, openBoard } from "example-react/e2e-fixtures";

import { seedBoard } from "../harness/scenario/seed.ts";
import { estimateOffset } from "../harness/timing/clock-sync.ts";
import { armEnd, chooseTimed, installTimingProbe, readMarks } from "../harness/timing/timing-probe.ts";
import { expect, test } from "../playwright/fixtures.ts";

test.describe("fixture checks", () => {
	test("clock offset error stays under 2 ms", async ({ devices }) => {
		const a = await devices.open("A");
		const b = await devices.open("B");

		for (const device of [a, b]) {
			await device.page.goto("/");

			expect((await estimateOffset(device.page)).errorMs).toBeLessThan(2);
		}
	});

	test("timing probe marks a local priority change", async ({ devices }) => {
		const a = await devices.open("A");

		await installTimingProbe(a.page);
		await createBoard(a.page, "Timed");
		await a.page.getByRole("button", { name: "New ticket", exact: true }).click();
		await a.page.getByRole("dialog").getByRole("textbox", { name: "Title" }).fill("timed");
		await a.page.getByRole("dialog").getByRole("button", { name: "Create ticket" }).click();
		await expect(a.page.getByRole("dialog")).toBeHidden();
		await a.page.getByRole("link", { name: /timed/ }).click();
		await a.page.waitForURL("**/tickets/*");

		const ticketId = new URL(a.page.url()).pathname.split("/").at(-1) ?? "";
		const card = `main a[href*="/tickets/${ticketId}"]`;
		const priority = a.page.getByRole("dialog").getByRole("combobox", { name: "Priority" });

		await expect(priority).toHaveText("Low");
		await armEnd(a.page, card, "Priority: High");
		await chooseTimed(priority, "High");

		await expect.poll(async () => (await readMarks(a.page)).frameEnd).not.toBeNull();

		const { start, end, frameEnd } = await readMarks(a.page);

		expect(start).not.toBeNull();
		expect(end).not.toBeNull();
		expect(end ?? 0).toBeGreaterThanOrEqual(start ?? Number.POSITIVE_INFINITY);
		expect(frameEnd ?? 0).toBeGreaterThanOrEqual(end ?? Number.POSITIVE_INFINITY);

		await armEnd(a.page, card, "Priority: Low");

		expect(await readMarks(a.page)).toStrictEqual({ start, end: null, frameEnd: null });
	});

	test("seeded board reaches a device", async ({ devices, remote }) => {
		seedBoard(remote.store, { name: "Seeded", tickets: 1000, seed: 1 });

		const b = await devices.open("B");

		await openBoard(b.page, "Seeded");

		await expect(b.page.getByText("1000 tickets").filter({ visible: true })).toBeVisible();
	});

	test("restart keeps the device signed in and its data", async ({ devices, remote }) => {
		const a = await devices.open("A", { persistent: true });

		await createBoard(a.page, "Persisted");
		await a.page.getByRole("button", { name: "New ticket", exact: true }).click();
		await a.page.getByRole("dialog").getByRole("textbox", { name: "Title" }).fill("kept");
		await a.page.getByRole("dialog").getByRole("button", { name: "Create ticket" }).click();
		await expect(a.page.getByRole("dialog")).toBeHidden();
		await expect
			.poll(() =>
				remote.store.query((state) => state.boards.flatMap((board) => board.tickets.map(({ title }) => title))),
			)
			.toContain("kept");

		const board = a.page.url();
		let connections = 0;

		a.proxy.onConnection(() => {
			connections++;
		});
		await a.setSyncing(false);
		await a.restart();
		await a.page.goto(board);

		await expect(a.page).toHaveURL(board);
		await expect(a.page.getByText("kept")).toBeVisible();
		expect(await a.app.query((state) => JSON.stringify(state).includes('"kept"'))).toBe(true);
		expect(connections).toBe(0);

		await a.setSyncing(true);

		await expect.poll(() => connections).toBeGreaterThan(0);
	});
});
