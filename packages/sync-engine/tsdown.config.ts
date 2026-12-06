import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/sync-engine.ts",
	replica: "src/replica.ts",
	connector: "src/connector.ts",
});

export default config;
