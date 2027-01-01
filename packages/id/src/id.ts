/**
 * Generates IDs without coordinating across replicas.
 *
 * @example
 * import { ID } from "@goodstate/id";
 *
 * const ticket = { id: ID.create(), title: "Fix login" };
 */
export class ID {
	/** Returns a random UUID v4. */
	public static create(): string {
		return crypto.randomUUID();
	}
}
