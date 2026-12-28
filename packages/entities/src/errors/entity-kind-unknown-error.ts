import { EntityError } from "./entity-error";

/**
 * Raised when `metadata.kind` names no registered entity class.
 *
 * @example
 * import { EntityKindUnknownError } from "@goodstate/entities/errors/entity-kind-unknown-error";
 *
 * try {
 * 	store.merge(entries);
 * } catch (error) {
 * 	if (!EntityKindUnknownError.is(error)) throw error;
 *
 * 	showUpdatePrompt(); // a newer app version wrote the entries
 * }
 */
export class EntityKindUnknownError extends EntityError {
	public override readonly name = "EntityKindUnknownError";

	constructor(kind: string, known: readonly string[]) {
		super(`Unknown entity kind ${JSON.stringify(kind)}. Expected one of ${known.join(", ")}.`);
	}
}
