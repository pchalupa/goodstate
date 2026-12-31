import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	"batch-queue": "src/batch-queue.ts",
	"fifo-queue": "src/fifo-queue.ts",
	"unique-queue": "src/unique-queue.ts",
});

export default config;
