import { SchemaError } from "./schema-error";

/** Raised when two different schemas share a title, so they can't both be exported under it. */
export class SchemaTitleConflictError extends SchemaError {
	public override readonly name = "SchemaTitleConflictError";

	constructor(title: string) {
		super(`Two different schemas share the title "${title}".`);
	}
}
