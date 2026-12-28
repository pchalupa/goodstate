import babel from "@rolldown/plugin-babel";
import { defineConfig, type UserConfig } from "tsdown";

export type { UserConfig };

/** Returns the tsdown config every library shares, which also writes the package `exports` from `entry`. */
export function libraryConfig(entry: UserConfig["entry"]): UserConfig {
	return defineConfig({
		entry,
		format: "esm",
		platform: "neutral",
		target: "es2024",
		unbundle: true,
		sourcemap: true,
		dts: true,
		clean: true,
		deps: { neverBundle: [/^@goodstate\//] },
		exports: { devExports: true },
		publint: true,
		attw: { profile: "esm-only" },
		outputOptions: { comments: { jsdoc: false } },
	});
}

/** Returns {@link libraryConfig} with the React Compiler added. */
export function reactLibraryConfig(entry: UserConfig["entry"]): UserConfig {
	return defineConfig({
		...libraryConfig(entry),
		plugins: [babel({ plugins: [["babel-plugin-react-compiler", { target: "19", panicThreshold: "all_errors" }]] })],
	});
}
