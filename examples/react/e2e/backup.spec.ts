import { createBoard, expect, setSyncing, test } from "./fixtures";

test.describe("Backup", () => {
	test("should merge a copy exported on one device into another that doesn't sync", async ({ page, openDevice }) => {
		const phone = await openDevice({ passkeysFrom: page, signedIn: true });

		await phone.goto("/profile");
		await setSyncing(phone, false);
		await createBoard(page, "Exported");
		await page.getByRole("link", { name: "Jan Novak" }).click();

		const [download] = await Promise.all([
			page.waitForEvent("download"),
			page.getByRole("button", { name: "Export copy" }).click(),
		]);

		expect(download.suggestedFilename()).toMatch(/^goodstate-backup-\d{4}-\d{2}-\d{2}\.json$/);

		const [fileChooser] = await Promise.all([
			phone.waitForEvent("filechooser"),
			phone.getByRole("button", { name: "Import copy" }).click(),
		]);

		await fileChooser.setFiles(await download.path());

		await expect(phone.getByRole("status")).toHaveText("Copy imported and merged.");

		await phone
			.getByRole("navigation")
			.getByRole("link", { name: /^Boards/ })
			.click();

		await expect(phone.getByRole("link", { name: "Exported", exact: true })).toBeVisible();
	});

	test("should reject a file that isn't an exported copy", async ({ page }) => {
		await page.goto("/profile");

		const [fileChooser] = await Promise.all([
			page.waitForEvent("filechooser"),
			page.getByRole("button", { name: "Import copy" }).click(),
		]);

		await fileChooser.setFiles({ name: "notes.json", mimeType: "application/json", buffer: Buffer.from("{}") });

		await expect(page.getByRole("alert")).toHaveText("This file isn't a copy exported from this app.");
	});

	test("should reject a copy exported with a different schema", async ({ page }) => {
		await page.goto("/profile");

		const [fileChooser] = await Promise.all([
			page.waitForEvent("filechooser"),
			page.getByRole("button", { name: "Import copy" }).click(),
		]);

		const copy = {
			$schema: "https://goodstate.dev/schemas/backup/v1.json",
			producer: { name: "@goodstate/backup", version: "0.0.0" },
			produced: "2026-12-15T00:00:00.000Z",
			schema: {
				$schema: "https://json-schema.org/draft/2020-12/schema",
				type: "object",
				properties: { unknownField: { type: "string" } },
				required: ["unknownField"],
			},
			content: {},
		};

		await fileChooser.setFiles({
			name: "other.json",
			mimeType: "application/json",
			buffer: Buffer.from(JSON.stringify(copy)),
		});

		await expect(page.getByRole("alert")).toHaveText("This copy is from a different version of the app.");
	});

	test("should keep data after the browser grants persistent storage", async ({ page }) => {
		await page.addInitScript(() => {
			let persisted = false;

			navigator.storage.persisted = async () => persisted;
			navigator.storage.persist = async () => {
				persisted = true;

				return true;
			};
		});
		await page.goto("/profile");

		await expect(page.getByText("The browser may clear this data when the device runs low on space.")).toBeVisible();

		await page.getByRole("button", { name: "Keep data" }).click();

		await expect(page.getByText("The browser keeps this data until you delete it.")).toBeVisible();
		await expect(page.getByRole("button", { name: "Keep data" })).toBeHidden();
	});
});
