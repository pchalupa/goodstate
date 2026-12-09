import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/sse-connector.ts",
	"errors/sse-connector-error": "src/errors/sse-connector-error.ts",
	"errors/sse-push-error": "src/errors/sse-push-error.ts",
});

export default config;
