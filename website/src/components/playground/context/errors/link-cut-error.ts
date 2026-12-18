/** Raised when a batch meets a cut link. */
export class LinkCutError extends Error {
	public override readonly name = "LinkCutError";

	constructor() {
		super("The link is cut.");
	}
}
