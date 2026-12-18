import { createBoard, expect, setOnline, test } from "example-react/e2e-fixtures";

test.describe("harness checks", () => {
	test("page is controlled by the service worker after the first visit", async ({ page }) => {
		await page.goto("/");
		await page.evaluate(() => navigator.serviceWorker.ready);
		await page.reload();

		expect(await page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
	});

	test("sync requests from a controlled page are routed", async ({ page }) => {
		await page.goto("/");
		await page.evaluate(() => navigator.serviceWorker.ready);
		await page.reload();

		const methods: string[] = [];

		await page.route("http://localhost:3002/**", (route) => {
			methods.push(route.request().method());

			return route.fallback();
		});

		await createBoard(page, "Routed");

		await expect.poll(() => methods).toContain("POST");
		await expect.poll(() => methods).toContain("GET");
	});

	test("offline emulation also cuts the service worker's network", async ({ page, context }) => {
		await page.goto("/");
		await page.evaluate(() => navigator.serviceWorker.ready);
		await page.reload();
		await context.setOffline(true);

		const response = await page.reload();

		expect(response?.fromServiceWorker()).toBe(true);
		expect(
			await page.evaluate(() =>
				fetch("/__probe").then(
					() => "ok",
					() => "failed",
				),
			),
		).toBe("failed");
	});

	test("cutting sockets ends the open event stream", async ({ page, openDevice }) => {
		await createBoard(page, "Streamed");

		const other = await openDevice({ passkeysFrom: page, signedIn: true });

		await other.goto("/");
		await other.getByRole("link", { name: "Streamed", exact: true }).click();
		await other.waitForURL("**/boards/*");
		await setOnline(page, false);
		await other.getByRole("button", { name: "New ticket", exact: true }).click();
		await other.getByRole("dialog").getByRole("textbox", { name: "Title" }).fill("from other");
		await other.getByRole("dialog").getByRole("button", { name: "Create ticket" }).click();
		await expect(other.getByRole("dialog")).toBeHidden();
		await page.waitForTimeout(3_000);
		await expect(page.getByText("from other")).toHaveCount(0);
		await setOnline(page, true);
		await expect(page.getByText("from other")).toBeVisible({ timeout: 15_000 });
	});
});
