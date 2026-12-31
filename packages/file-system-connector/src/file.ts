import type { FileHandle } from "node:fs/promises";

import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
import type { Entries } from "@goodstate/sync-engine/connector";

import { FileMalformedError } from "./errors/file-malformed-error";

/** JSON object of entries in a file the app opened, read and overwritten as a whole and never closed here. */
export class File {
	readonly #handle: FileHandle;

	constructor(handle: FileHandle) {
		this.#handle = handle;
	}

	/** Returns every saved root, or none from a blank file. */
	public async read(): Promise<Record<string, unknown>> {
		const bytes = await this.#read();
		const text = bytes.toString("utf8");

		try {
			const saved: unknown = JSON.parse(text.trim() || "{}");

			assertPlainObject(saved);

			return saved;
		} catch (error) {
			throw new FileMalformedError({ cause: error });
		}
	}

	/** Makes room, covers the old content with the new, then trims, so the file holds a whole object between steps. */
	public async replace(entries: Entries): Promise<void> {
		const text = JSON.stringify(entries);
		const length = Buffer.byteLength(text);
		const { size } = await this.#handle.stat();
		const covering = Buffer.alloc(Math.max(size, length), " ");

		try {
			await this.#write(covering, size);
		} catch (error) {
			await this.#handle.truncate(size).catch(() => undefined);

			throw error;
		}

		covering.write(text);
		await this.#write(covering, 0);

		const { size: written } = await this.#handle.stat();
		const appended = written > covering.length;

		if (appended) {
			await this.#handle.truncate(0);
			await this.#write(covering.subarray(0, length), 0);
		} else {
			await this.#handle.truncate(length);
		}

		await this.#handle.sync();
	}

	/** Reads all bytes from the start, wherever the file's position is. */
	async #read(): Promise<Buffer> {
		const { size } = await this.#handle.stat();
		const buffer = Buffer.alloc(size);
		let offset = 0;
		let bytesRead: number;

		do {
			({ bytesRead } = await this.#handle.read({ buffer, offset, position: offset }));

			offset += bytesRead;
		} while (bytesRead > 0);

		return buffer.subarray(0, offset);
	}

	/** Writes `bytes` from `position` on, at the same position in the file unless the system appends every write. */
	async #write(bytes: Buffer, position: number): Promise<void> {
		let written = position;

		while (written < bytes.length) {
			const { bytesWritten } = await this.#handle.write(bytes, written, bytes.length - written, written);

			written += bytesWritten;
		}
	}
}
