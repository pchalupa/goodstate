import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/durable-object-connector.ts",
	"tests/memory-storage": "tests/memory-storage.ts",
});

export default config;
