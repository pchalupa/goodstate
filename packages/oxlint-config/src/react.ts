import { defineConfig } from "oxlint";

export default defineConfig({
	plugins: ["react"],
	rules: {
		"react/react-in-jsx-scope": "off",
		"react/exhaustive-deps": "error",
	},
});
