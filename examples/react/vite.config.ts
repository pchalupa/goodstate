import Babel from "@rolldown/plugin-babel";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import React, { reactCompilerPreset } from "@vitejs/plugin-react";
/// <reference types="vitest" />
import { defineConfig, loadEnv } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig(({ mode }) => ({
	plugins: [
		VitePWA({ registerType: "autoUpdate", devOptions: { enabled: true } }),
		tanstackRouter(),
		React(),
		Babel({ presets: [reactCompilerPreset({ target: "19" })] }),
	],
	resolve: {
		tsconfigPaths: true,
		alias: { ...(process.env.EVALUATION_SCHEMA && { "example-schema": process.env.EVALUATION_SCHEMA }) },
	},
	oxc: {
		target: "es2022",
	},
	test: {
		globals: true,
		environment: "jsdom",
		exclude: ["**/node_modules/**", "e2e/**"],
		setupFiles: ["fake-indexeddb/auto"],
		env: loadEnv(mode, process.cwd(), ""),
	},
}));
