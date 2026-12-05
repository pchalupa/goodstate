import { EntityError } from "./entity-error";

/** Raised when an encoded entity doesn't have the shape its kind requires. */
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
