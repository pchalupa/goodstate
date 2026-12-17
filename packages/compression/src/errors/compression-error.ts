/** Base class of `@goodstate/compression` errors */
export class CompressionError extends Error {
	public override readonly name: string = "CompressionError";

	constructor(options?: ErrorOptions) {
		super("Compression failed.", options);
	}

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
