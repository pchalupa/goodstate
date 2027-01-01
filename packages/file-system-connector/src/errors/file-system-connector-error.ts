/**
 * Base class of `@goodstate/file-system-connector` errors.
 *
 * @example
 * import { FileSystemConnectorError } from "@goodstate/file-system-connector/errors/file-system-connector-error";
 *
 * sync.onError((error) => {
 * 	if (FileSystemConnectorError.is(error)) console.error("Can't use the file", error.message);
 * });
 */
export class FileSystemConnectorError extends Error {
	public override readonly name: string = "FileSystemConnectorError";

	/** Matches this error class and its subclasses. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
