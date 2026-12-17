import { expect, test } from "@playwright/test";

test.describe("Playground", () => {
	test("syncs an item added on one replica to the other", async ({ page }) => {
		await page.goto("/");

		const replicaA = page.locator('gs-replica-panel[data-replica="a"]');
		const replicaB = page.locator('gs-replica-panel[data-replica="b"]');

		await expect(replicaA.locator("gs-status-chip")).toHaveText("● connected");
		await expect(replicaB.locator("gs-status-chip")).toHaveText("● connected");

		await replicaA.getByRole("textbox", { name: "New item on Replica A" }).fill("Deploy the parachute");
		await replicaA.getByRole("button", { name: "Add" }).click();

		await expect(replicaB.getByRole("textbox", { name: "Item title" }).last()).toHaveValue("Deploy the parachute");
	});
});
