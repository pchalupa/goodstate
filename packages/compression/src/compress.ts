import { assertFunction } from "@goodstate/guards/assert-function";
import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";
import { CompressionError } from "./errors/compression-error";

/**
 * Gzips `text`, or returns `text` itself where `CompressionStream` is missing.
 *
 * @example
 * const body = await compress(json);
 */
export async function compress(text: string): Promise<Uint8Array<ArrayBuffer> | string> {
	try {
		assertFunction(CompressionStream);

		const compressed = await new Response(
			new Blob([text]).stream().pipeThrough(new CompressionStream("gzip")),
		).arrayBuffer();

		return new Uint8Array(compressed);
	} catch (error) {
		if (AssertionFailedError.is(error)) return text;

		throw new CompressionError({ cause: error });
	}
}
