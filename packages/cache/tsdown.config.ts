import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	"invalidatable-cache": "src/invalidatable-cache.ts",
	lazy: "src/lazy.ts",
});

export default config;
