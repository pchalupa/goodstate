import { defineConfig, devices } from "@playwright/test";

const baseURL = "http://localhost:3104";

export default defineConfig({
	testDir: "./e2e",
	testMatch: "**/*.spec.ts",
	fullyParallel: true,
	reporter: "list",
	use: {
		baseURL,
		trace: "on-first-retry",
	},
	projects: [{ name: "chromium", use: devices["Desktop Chrome"] }],
	webServer: {
		reuseExistingServer: true,
		command: "pnpm exec astro dev --port 3104 --ignore-lock",
		url: baseURL,
	},
});
