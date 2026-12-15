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
});

export default config;
