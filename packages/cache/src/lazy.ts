const unloaded: unique symbol = Symbol("unloaded");

/**
 * Value computed on first use and kept for good, falsy values included.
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

	/** Returns the value, computing it on the first call. */
	public ensure(): Value {
		if (this.#value === unloaded) this.#value = this.#load();

		return this.#value;
	}
}
