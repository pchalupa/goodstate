import { afterEach, describe, expect, it, vi } from "vitest";

import { compress } from "./compress";
import { CompressionError } from "./errors/compression-error";

/** Gunzips `bytes` into text. */
const gunzip = (bytes: Uint8Array<ArrayBuffer>) =>
	new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"))).text();

describe("compress", () => {
	afterEach(() => {
		vi.restoreAllMocks();
		vi.unstubAllGlobals();
	});

	it("streams text from a Blob into gzip", async () => {
		const stream = vi.spyOn(Blob.prototype, "stream");

		await compress("cs");

		expect(stream).toHaveBeenCalledOnce();
	});

	it("gzips text", async () => {
		const text = "Příliš žluťoučký kůň 🐎";

		const compressed = await compress(text);

		if (typeof compressed === "string") throw new TypeError("Expected compressed bytes.");

		expect(compressed.slice(0, 2)).toStrictEqual(new Uint8Array([0x1f, 0x8b]));
		expect(await gunzip(compressed)).toBe(text);
	});

	it("returns the text when CompressionStream is missing", async () => {
		vi.stubGlobal("CompressionStream", undefined);

		expect(await compress("cs")).toBe("cs");
	});

	it("wraps gzip failures in CompressionError", async () => {
		const failure = new Error("gzip failed");
		vi.spyOn(Blob.prototype, "stream").mockImplementation(() => {
			throw failure;
		});

		const error = await compress("cs").catch((reason: unknown) => reason);

		expect(error).toBeInstanceOf(CompressionError);
		expect(error).toHaveProperty("cause", failure);
	});
});
