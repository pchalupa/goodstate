import { defineConfig } from "oxlint";

export default defineConfig({
	plugins: ["typescript"],
	jsPlugins: ["@goodstate/oxlint-config/plugin"],
	rules: {
		"typescript/no-explicit-any": "error",
		"typescript/no-inferrable-types": "error",
		"typescript/no-unnecessary-template-expression": "error",
		"typescript/prefer-as-const": "error",
		"typescript/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
		"typescript/no-import-type-side-effects": "error",
		"typescript/no-extraneous-class": ["error", { allowStaticOnly: true }],
		"typescript/consistent-type-assertions": ["error", { assertionStyle: "never" }],
		"typescript/ban-ts-comment": "error",
		"typescript/consistent-type-definitions": ["error", "interface"],
		"typescript/no-non-null-assertion": "error",
		"typescript/prefer-for-of": "error",
		"typescript/no-dynamic-delete": "error",
		"typescript/array-type": ["error", { default: "array-simple" }],
		"typescript/parameter-properties": "error",
		"typescript/explicit-member-accessibility": [
			"error",
			{ accessibility: "explicit", overrides: { constructors: "no-public" } },
		],
		"goodstate/prefer-hash-private": "error",
		"goodstate/no-static-private-through-this": "error",
	},
});
