import { FileSystemConnectorError } from "./file-system-connector-error";

/**
 * Raised when the file's content isn't a JSON object, with the `SyntaxError` as its `cause` when it isn't JSON at all.
 *
 * @example
 * import { FileMalformedError } from "@goodstate/file-system-connector/errors/file-malformed-error";
 *
 * sync.onError((error) => {
 * 	if (FileMalformedError.is(error)) console.error("Fix or remove the file, then restart the app", error.cause);
 * });
 */
export class FileMalformedError extends FileSystemConnectorError {
	public override readonly name = "FileMalformedError";

	constructor(options?: ErrorOptions) {
		super("Expected the file's content to be a JSON object.", options);
	}
}
