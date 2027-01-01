const stale: unique symbol = Symbol("stale");

/**
 * Caches the first result, including falsy values, until invalidated.
 *
 * @example
 * import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";
 *
 * const token = new InvalidatableCache<string>();
 *
 * token.ensure(() => crypto.randomUUID()); // generates
 * token.ensure(() => crypto.randomUUID()); // cached
 * token.invalidate(); // on sign-out
 * token.ensure(() => crypto.randomUUID()); // generates again
 */
export class InvalidatableCache<Value> {
	#value: Value | typeof stale = stale;

	/** Runs `load` only on a cache miss. */
	public ensure(load: () => Value): Value {
		if (this.#value === stale) this.#value = load();

		return this.#value;
	}

	/** Forces the next `ensure` to reload. */
	public invalidate(): void {
		this.#value = stale;
	}
}
