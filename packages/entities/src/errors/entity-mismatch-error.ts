import { EntityError } from "./entity-error";

/**
 * Raised when a value isn't an instance of the expected entity class.
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 * import { EntityMismatchError } from "@goodstate/entities/errors/entity-mismatch-error";
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 *
 * try {
 * 	GMap.assert(new Codec().decode(JSON.parse(text)));
 * } catch (error) {
 * 	if (!EntityMismatchError.is(error)) throw error;
 *
 * 	console.warn("Expected the settings as a map.", error);
 * }
 */
export class EntityMismatchError extends EntityError {
	public override readonly name = "EntityMismatchError";

	constructor(expected: string) {
		super(`Expected an instance of ${expected}.`);
	}
}
