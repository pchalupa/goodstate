/**
 * Sends events to a single delegate.
 *
 * @example
 * import type { Delegatable } from "@goodstate/observable";
 *
 * interface UploadDelegate {
 * 	uploadDidFinish(url: string): void;
 * }
 *
 * const upload: Delegatable<UploadDelegate> = {
 * 	delegate: { uploadDidFinish: (url) => console.log(url) },
 * };
 * upload.delegate?.uploadDidFinish("/photo.jpg");
 */
export interface Delegatable<Delegate> {
	/** Events are dropped while the delegate is unset. */
	delegate?: Delegate;
}
