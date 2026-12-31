import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

/** Config that keeps the only entry on its own subpath, because tsdown would export it as the package root. */
const config: UserConfig = {
	...libraryConfig({ "fifo-queue": "src/fifo-queue.ts" }),
	exports: {
		devExports: true,
		customExports: ({ ".": fifoQueue, ...exports }) => ({ "./fifo-queue": fifoQueue, ...exports }),
	},
};

export default config;
