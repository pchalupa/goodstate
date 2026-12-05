import { EntityError } from "./entity-error";

/** Raised when a value isn't an instance of the expected entity class. */
export class EntityMismatchError extends EntityError {
	public override readonly name = "EntityMismatchError";

	constructor(expected: string) {
		super(`Expected an instance of ${expected}.`);
	}
}
