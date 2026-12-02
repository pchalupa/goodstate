import { expect, failRemote, test } from "./fixtures";

test.describe("Boards", () => {
	test("lists the synced boards once the engine is ready", async ({ page, seedBoards }) => {
		await seedBoards([
			{ id: "launch", name: "Launch", description: "", tickets: [] },
			{ id: "ideas", name: "Ideas", description: "", tickets: [] },
		]);
		await page.goto("/");

		await expect(page.getByText("Synced", { exact: true })).toBeVisible();
		await expect(page.getByRole("listitem")).toHaveText(["Launch (0 tickets)", "Ideas (0 tickets)"]);
	});

	test("shows the failure when the sync server refuses the connection", async ({ page }) => {
		await failRemote(page, 500);
		await page.goto("/");

		await expect(page.getByText("Sync failed: The sync engine disconnected", { exact: true })).toBeVisible();
		await expect(page.getByRole("listitem")).toHaveCount(0);
	});
});
