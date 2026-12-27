import { defineConfig } from "oxlint";

import jsdoc from "./jsdoc.ts";
import react from "./react.ts";
import style from "./style.ts";
import typescript from "./typescript.ts";
import vitest from "./vitest.ts";

export default defineConfig({
	extends: [typescript, react, style, vitest, jsdoc],
	plugins: ["typescript", "unicorn", "oxc", "import", "react", "promise", "vitest", "jsdoc"],
	jsPlugins: ["@stylistic/eslint-plugin", "eslint-plugin-perfectionist", "@goodstate/oxlint-config/plugin"],
	categories: {
		correctness: "error",
		suspicious: "error",
		perf: "error",
		pedantic: "off",
		restriction: "off",
		style: "off",
	},
	rules: {
		"oxc/no-map-spread": "error",
		"oxc/no-accumulating-spread": "error",
		"oxc/no-async-endpoint-handlers": "off",

		"default-param-last": "error",
		"no-else-return": "error",
		"no-param-reassign": "error",
		"one-var": ["error", "never"],
		"no-loop-func": "error",
		"no-await-in-loop": "off",

		"eslint/eqeqeq": "error",
		"eslint/no-unused-expressions": ["error", { allowTaggedTemplates: true }],
		"eslint/curly": ["error", "multi-line"],
		"eslint/no-use-before-define": ["error", { functions: false }],

		"import/no-cycle": "error",
		"import/consistent-type-specifier-style": ["error", "prefer-top-level-if-only-type-imports"],
	},
});
