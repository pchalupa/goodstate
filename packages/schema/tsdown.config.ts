import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	index: "src/index.ts",
	schema: "src/schema.ts",
	shape: "src/shape.ts",
	"array-shape": "src/array-shape.ts",
	"boolean-shape": "src/boolean-shape.ts",
	"enumeration-shape": "src/enumeration-shape.ts",
	"number-shape": "src/number-shape.ts",
	"object-shape": "src/object-shape.ts",
	"string-shape": "src/string-shape.ts",
	"errors/json-schema-unsupported-error": "src/errors/json-schema-unsupported-error.ts",
	"errors/schema-error": "src/errors/schema-error.ts",
	"errors/schema-title-conflict-error": "src/errors/schema-title-conflict-error.ts",
	"errors/shape-unsupported-error": "src/errors/shape-unsupported-error.ts",
});

export default config;
