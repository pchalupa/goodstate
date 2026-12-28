/**
 * Base class of `@goodstate/entities` errors.
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 * import { EntityError } from "@goodstate/entities/errors/entity-error";
 *
 * try {
 * 	new Codec().decode(JSON.parse(message));
 * } catch (error) {
 * 	if (!EntityError.is(error)) throw error;
 *
 * 	console.warn("Ignored a message that isn't a valid entity.", error);
 * }
 */
export class EntityError extends Error {
	public override readonly name: string = "EntityError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
