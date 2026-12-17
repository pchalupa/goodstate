/** Base class of `@goodstate/store` errors */
export class StoreError extends Error {
	public override readonly name: string = "StoreError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
