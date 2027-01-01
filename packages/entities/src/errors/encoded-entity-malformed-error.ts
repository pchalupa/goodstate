import { EntityError } from "./entity-error";

/**
 * Raised when encoded data doesn't match its entity kind.
 *
 * @example
 * import { EncodedEntityMalformedError } from "@goodstate/entities/errors/encoded-entity-malformed-error";
 *
 * try {
 * 	store.merge(entries);
 * } catch (error) {
 * 	if (EncodedEntityMalformedError.is(error)) console.warn("Invalid entity data", error);
 * 	else throw error;
 * }
 */
export class EncodedEntityMalformedError extends EntityError {
	public override readonly name = "EncodedEntityMalformedError";

	constructor(kind?: string) {
		if (kind === undefined) {
			super("Encoded entity is malformed. Expected { key, data, metadata: { kind: string } }.");
		} else {
			super(`Encoded ${kind} is malformed.`);
		}
	}
}
