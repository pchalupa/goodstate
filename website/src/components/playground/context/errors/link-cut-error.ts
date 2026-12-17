/** Raised when a batch or a connection attempt meets a cut link. */
export class LinkCutError extends Error {
	public override readonly name = "LinkCutError";

	constructor() {
		super("The link is cut.");
	}
}
