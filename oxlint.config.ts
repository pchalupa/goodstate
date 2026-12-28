import config from "@goodstate/oxlint-config";
import { defineConfig } from "oxlint";

export default defineConfig({
	extends: [config],
	overrides: [
		{
			files: ["**/examples/react/src/routes/**"],
			rules: { "unicorn/filename-case": "off" },
		},
		{
			files: ["**/examples/**"],
			rules: { "oxc/no-map-spread": "off", "unicorn/no-array-reduce": "off" },
		},
	],
	ignorePatterns: [
		"**/node_modules",
		"**/dist",
		"**/dev-dist",
		"**/coverage",
		"**/examples/react/src/routeTree.gen.ts",
	],
});
