import { defineConfig } from "oxlint";

export default defineConfig({
	plugins: ["vitest"],
	rules: {
		"vitest/require-mock-type-parameters": "off",
		"vitest/prefer-to-have-length": "error",
		"vitest/require-top-level-describe": "error",
		"vitest/prefer-strict-equal": "error",
		"vitest/valid-title": ["error", { mustMatch: { it: "^[a-z]" } }],
		"vitest/no-identical-title": "error",
		"vitest/consistent-test-it": ["error", { fn: "it" }],
	},
});
