import { libraryConfig, type UserConfig } from "@goodstate/build-config/tsdown";

const config: UserConfig = libraryConfig({
	entity: "src/entity.ts",
	codable: "src/codable.ts",
	codec: "src/codec.ts",
	"errors/encoded-entity-malformed-error": "src/errors/encoded-entity-malformed-error.ts",
	"errors/entity-error": "src/errors/entity-error.ts",
	"errors/entity-kind-unknown-error": "src/errors/entity-kind-unknown-error.ts",
	"errors/entity-mismatch-error": "src/errors/entity-mismatch-error.ts",
	"errors/rga-items-unplaced-error": "src/errors/rga-items-unplaced-error.ts",
	"kinds/lww-register": "src/kinds/lww-register.ts",
	"kinds/lww-map": "src/kinds/lww-map.ts",
	"kinds/rga": "src/kinds/rga.ts",
});

export default config;
