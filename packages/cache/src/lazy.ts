const unloaded: unique symbol = Symbol("unloaded");

/**
 * Computes once on demand and caches even falsy results.
 *
 * @example
 * import { Lazy } from "@goodstate/cache/lazy";
 *
 * const replicaId = new Lazy(() => crypto.randomUUID()); // nothing generated yet
 *
 * replicaId.ensure(); // generates
 * replicaId.ensure(); // cached
 */
export class Lazy<Value> {
	readonly #load: () => Value;
	#value: Value | typeof unloaded = unloaded;

	constructor(load: () => Value) {
		this.#load = load;
	}

	/** Reuses the first successful result. */
	public ensure(): Value {
		if (this.#value === unloaded) this.#value = this.#load();

		return this.#value;
	}
}
