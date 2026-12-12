const unloaded: unique symbol = Symbol("unloaded");

/**
 * Value computed on first use and kept for good. Falsy values are cached too.
 *
 * @example
 * const replicaId = new Lazy(() => ID.create()); // nothing generated yet
 * replicaId.ensure(); // generates
 * replicaId.ensure(); // cached
 */
export class Lazy<Value> {
	private load: () => Value;
	private value: Value | typeof unloaded = unloaded;

	constructor(load: () => Value) {
		this.load = load;
	}

	public ensure(): Value {
		if (this.value === unloaded) this.value = this.load();

		return this.value;
	}
}
