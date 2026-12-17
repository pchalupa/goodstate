import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	compress: "src/compress.ts",
	decompress: "src/decompress.ts",
	"errors/compression-error": "src/errors/compression-error.ts",
	"errors/compressed-data-corrupt-error": "src/errors/compressed-data-corrupt-error.ts",
	"errors/compression-unsupported-error": "src/errors/compression-unsupported-error.ts",
	"errors/decompressed-too-large-error": "src/errors/decompressed-too-large-error.ts",
});

export default config;
