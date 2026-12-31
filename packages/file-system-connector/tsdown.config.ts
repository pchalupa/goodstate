import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/file-system-connector.ts",
	"errors/file-system-connector-error": "src/errors/file-system-connector-error.ts",
	"errors/file-malformed-error": "src/errors/file-malformed-error.ts",
});

export default config;
