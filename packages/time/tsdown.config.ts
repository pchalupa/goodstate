import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/time.ts",
	"errors/counter-overflow-error": "src/errors/counter-overflow-error.ts",
	"errors/time-error": "src/errors/time-error.ts",
	"errors/timestamp-malformed-error": "src/errors/timestamp-malformed-error.ts",
});

export default config;
