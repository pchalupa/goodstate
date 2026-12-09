import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/redis-connector.ts",
	"errors/redis-connector-error": "src/errors/redis-connector-error.ts",
	"errors/redis-message-error": "src/errors/redis-message-error.ts",
	"errors/redis-reply-error": "src/errors/redis-reply-error.ts",
	"tests/memory-redis": "tests/memory-redis.ts",
});

export default config;
