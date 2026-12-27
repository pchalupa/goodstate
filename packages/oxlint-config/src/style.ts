import { defineConfig } from "oxlint";

export default defineConfig({
	plugins: ["unicorn"],
	jsPlugins: ["@stylistic/eslint-plugin", "eslint-plugin-perfectionist"],
	rules: {
		"unicorn/consistent-function-scoping": "off",
		"unicorn/prefer-add-event-listener": "off",
		"unicorn/throw-new-error": "error",
		"unicorn/prefer-type-error": "error",
		"unicorn/prefer-at": "error",
		"unicorn/no-array-for-each": "error",
		"unicorn/no-array-reduce": "error",
		"unicorn/prefer-array-some": "error",
		"unicorn/prefer-array-flat": "error",
		"unicorn/prefer-regexp-test": "error",
		"unicorn/prefer-date-now": "error",
		"unicorn/no-useless-iterator-to-array": "error",
		"unicorn/filename-case": ["error", { case: "kebabCase" }],

		"@stylistic/padding-line-between-statements": [
			"error",
			{ blankLine: "always", prev: ["const", "let"], next: "*" },
			{ blankLine: "any", prev: ["const", "let"], next: ["const", "let"] },
			{ blankLine: "always", prev: "*", next: "if" },
			{ blankLine: "always", prev: "if", next: "*" },
			{ blankLine: "always", prev: "*", next: "return" },
			{ blankLine: "always", prev: ["function", "export"], next: "*" },
			{ blankLine: "always", prev: "*", next: ["function", "export"] },
			{ blankLine: "always", prev: ["for", "while", "do"], next: "*" },
			{ blankLine: "always", prev: "*", next: ["for", "while", "do"] },
			{
				blankLine: "any",
				prev: ["function-overload", { selector: "ExportNamedDeclaration[declaration.type='TSDeclareFunction']" }],
				next: "*",
			},
		],
		"@stylistic/lines-between-class-members": [
			"error",
			{ enforce: [{ blankLine: "always", prev: "*", next: "method" }] },
		],

		"perfectionist/sort-classes": [
			"error",
			{
				type: "unsorted",
				groups: ["property", "private-property", "unknown"],
				newlinesBetween: 1,
				newlinesInside: "ignore",
			},
		],
	},
});
