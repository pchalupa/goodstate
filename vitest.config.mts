import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		projects: ["packages/*", "examples/*", "website"],
		coverage: {
			exclude: ["**/coverage", "**/dist", "**/*.config.*", "**/*.gen.*"],
			thresholds: { lines: 70 },
		},
	},
	cacheDir: "./node_modules/.cache/vitest",
});
