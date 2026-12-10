import { defineConfig, type UserConfig } from "tsdown";

const config: UserConfig = defineConfig({
	entry: { sync: "src/vercel-handler.ts" },
	outDir: "dist",
	format: "esm",
	platform: "node",
	fixedExtension: false,
	sourcemap: true,
	clean: true,
	deps: { alwaysBundle: [/^@goodstate\//, "example-schema"] },
});

export default config;
