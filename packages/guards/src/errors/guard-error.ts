/** Base class of `@goodstate/guards` errors */
export class GuardError extends Error {
	public override readonly name: string = "GuardError";
}
