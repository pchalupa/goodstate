/** Base class of `@goodstate/store` errors */
export class StoreError extends Error {
	public override readonly name: string = "StoreError";
}
