import { expect, test } from "@playwright/test";

const content = ".sl-markdown-content";

test.describe("Start", () => {
	test("opens the quick start from the landing page", async ({ page }) => {
		await page.goto("/");

		const quickStart = page.getByRole("link", { name: "Quick start" });

		await expect(quickStart).toHaveAttribute("href", "/start/quick-start/");
		await quickStart.click();
		await expect(page.getByRole("heading", { level: 1, name: "Quick start" })).toBeVisible();
	});

	test("lists the Start pages in the sidebar", async ({ page }) => {
		await page.goto("/start/introduction/");

		await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText([
			"Introduction",
			"Quick start",
			"How it works",
		]);
	});

	test("shows each step's source", async ({ page }) => {
		await page.goto("/start/quick-start/");

		const sources = page.locator(`${content} figure`);

		await expect(sources.filter({ hasText: "src/schema.ts" }).first()).toContainText("new Schema(");
		await expect(sources.filter({ hasText: "src/todo-list.tsx" }).first()).toContainText("useQuery(");
		await expect(sources.filter({ hasText: "src/server.ts" }).first()).toContainText("streamSSE(");
		await expect(sources.filter({ hasText: "src/store.ts" }).last()).toContainText("new SseConnector(");

		const stepThree = sources.filter({ hasText: "src/store.ts" }).nth(1);

		await expect(stepThree.locator(".ec-line.ins").filter({ hasText: "new BroadcastConnector(" })).toBeVisible();
		await expect(stepThree.locator(".ec-line:not(.ins)").filter({ hasText: "new Store(schema)" })).toBeVisible();
	});

	test("explains how it works", async ({ page }) => {
		await page.goto("/start/how-it-works/");

		await expect(page.locator(content).getByRole("heading", { level: 2 })).toHaveText([
			"Every replica holds the whole state",
			"How values merge",
			"Sync engines attach from outside",
			"The sync engine’s states",
			"The server is a replica",
			"Where to go next",
		]);

		const mergeTable = page
			.getByRole("table")
			.filter({ has: page.getByRole("columnheader", { name: "Value", exact: true }) });

		await expect(mergeTable.locator("tbody td:first-child")).toHaveText(["Single value", "Object", "Array"]);
		await expect(page.locator(content).getByRole("link", { name: /playground/i })).toHaveAttribute(
			"href",
			"/#playground",
		);
	});

	test("draws the replicas without overflowing a phone", async ({ page }) => {
		await page.setViewportSize({ width: 375, height: 800 });
		await page.goto("/start/how-it-works/");

		const diagram = page.getByRole("img", { name: "Replicas and their links" });

		await expect(diagram).toBeVisible();
		expect((await diagram.boundingBox())?.width).toBeLessThanOrEqual(375);
	});

	test("introduces the parts and how to adopt Goodstate in stages", async ({ page }) => {
		await page.goto("/start/introduction/");

		await expect(page.locator(content).getByRole("heading", { level: 2 })).toHaveText([
			"The parts",
			"Adopt Goodstate in stages",
			"See it running",
			"Coding agents",
			"Where to go next",
		]);
	});
});
