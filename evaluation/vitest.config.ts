import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		projects: [
			{
				extends: true,
				test: {
					name: "unit",
					include: ["**/*.test.ts"],
					exclude: [
						"**/node_modules/**",
						".builds/**",
						"results/**",
						".dev-results/**",
						"scenarios/**",
						"checks/**",
						"convergence/**",
					],
				},
			},
			{
				extends: true,
				test: {
					name: "convergence",
					include: ["convergence/**/*.test.ts"],
				},
			},
		],
	},
});
