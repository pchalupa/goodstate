import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/index-db-connector.ts",
	"errors/index-db-connector-error": "src/errors/index-db-connector-error.ts",
	"errors/index-db-uninitialized-error": "src/errors/index-db-uninitialized-error.ts",
});

export default config;
