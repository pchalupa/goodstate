/**
 * Source of identities that stay unique across replicas without coordination.
 *
 * @example
 * import { ID } from "@goodstate/id";
 *
 * const key = ID.create(); // "9f1d0b07-7a3c-4d1e-9f52-6c2a4e8b1d30", different on every call
 */
export class ID {
	/** Returns a random UUID v4. */
	public static create(): string {
		return crypto.randomUUID();
	}
}
