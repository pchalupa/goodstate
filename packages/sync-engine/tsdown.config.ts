import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/sync-engine.ts",
	replica: "src/replica.ts",
	connector: "src/connector.ts",
	"errors/sync-engine-error": "src/errors/sync-engine-error.ts",
	"errors/sync-engine-not-connected-error": "src/errors/sync-engine-not-connected-error.ts",
});

export default config;
