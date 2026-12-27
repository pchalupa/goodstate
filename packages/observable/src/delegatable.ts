/**
 * Object that reports its events to a single delegate, unlike an `Observable`.
 *
 * @example
 * import type { Delegatable } from "@goodstate/observable";
 *
 * interface UploadDelegate {
 * 	uploadDidFinish(url: string): void;
 * }
 *
 * class Upload implements Delegatable<UploadDelegate> {
 * 	public delegate?: UploadDelegate;
 *
 * 	private finish(url: string): void {
 * 		this.delegate?.uploadDidFinish(url);
 * 	}
 * }
 */
export interface Delegatable<Delegate> {
	/** Receiver of this object's events, which are dropped while it's unset. */
	delegate?: Delegate;
}
