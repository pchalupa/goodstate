import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = {
	...libraryConfig({
		index: "src/backup.ts",
		"errors/backup-error": "src/errors/backup-error.ts",
		"errors/backup-malformed-error": "src/errors/backup-malformed-error.ts",
		"errors/backup-schema-mismatch-error": "src/errors/backup-schema-mismatch-error.ts",
	}),
	exports: { devExports: true, customExports: { "./schemas/*": "./schemas/*" } },
};

export default config;
