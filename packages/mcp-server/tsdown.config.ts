import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/store-mcp-server.ts",
	"errors/patch-error": "src/errors/patch-error.ts",
	"errors/query-error": "src/errors/query-error.ts",
});

export default config;
