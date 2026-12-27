const stale: unique symbol = Symbol("stale");

/**
 * Lazily computed value kept until invalidated, falsy values included.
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
	private value: Value | typeof stale = stale;

	/** Returns the kept value, computing it with `load` first when there's none. */
	public ensure(load: () => Value): Value {
		if (this.value === stale) this.value = load();

		return this.value;
	}

	/** Drops the kept value, so the next {@link InvalidatableCache.ensure} computes it again. */
	public invalidate(): void {
		this.value = stale;
	}
}
