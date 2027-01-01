import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	"is-array": "src/is-array.ts",
	"is-mutable-array": "src/is-mutable-array.ts",
	"is-null": "src/is-null.ts",
	"is-object": "src/is-object.ts",
	"is-plain-object": "src/is-plain-object.ts",
	"is-string": "src/is-string.ts",
	"is-function": "src/is-function.ts",
	"is-boolean": "src/is-boolean.ts",
	"is-json": "src/is-json.ts",
	"assert-array": "src/assert-array.ts",
	"assert-mutable-array": "src/assert-mutable-array.ts",
	"assert-null": "src/assert-null.ts",
	"assert-object": "src/assert-object.ts",
	"assert-plain-object": "src/assert-plain-object.ts",
	"assert-string": "src/assert-string.ts",
	"errors/assertion-failed-error": "src/errors/assertion-failed-error.ts",
	"errors/guard-error": "src/errors/guard-error.ts",
	"assert-function": "src/assert-function.ts",
	"assert-boolean": "src/assert-boolean.ts",
	"assert-json": "src/assert-json.ts",
});

export default config;
