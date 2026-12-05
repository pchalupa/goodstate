import { EntityError } from "./entity-error";

/** Raised when `metadata.kind` names no registered entity class. */
export class EntityKindUnknownError extends EntityError {
	public override readonly name = "EntityKindUnknownError";

	constructor(kind: string, known: readonly string[]) {
		super(`Unknown entity kind ${JSON.stringify(kind)}. Expected one of ${known.join(", ")}.`);
	}
}
