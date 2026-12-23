import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/sse-connector.ts",
	"errors/sse-connector-error": "src/errors/sse-connector-error.ts",
	"errors/sse-push-error": "src/errors/sse-push-error.ts",
	"errors/sse-stream-error": "src/errors/sse-stream-error.ts",
	"errors/sse-subscribe-error": "src/errors/sse-subscribe-error.ts",
	"errors/sse-message-malformed-error": "src/errors/sse-message-malformed-error.ts",
	"sse-codec": "src/sse-codec.ts",
});

export default config;
