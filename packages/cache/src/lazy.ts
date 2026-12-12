import { InvalidatableCache } from "./invalidatable-cache";

/**
 * Value computed on first read and kept for good. Falsy values are cached too.
 *
 * @example
 * const replicaId = new Lazy(() => ID.create()); // nothing generated yet
 * replicaId.value; // generates
 * replicaId.value; // cached
 */
export class Lazy<Value> {
	private load: () => Value;
	private cache = new InvalidatableCache<Value>();

	constructor(load: () => Value) {
		this.load = load;
	}

	public get value(): Value {
		return this.cache.ensure(this.load);
	}
}
