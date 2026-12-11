import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/store.ts",
	"errors/schema-unsupported-error": "src/errors/schema-unsupported-error.ts",
	"errors/store-error": "src/errors/store-error.ts",
});

export default config;
