import type { FileHandle } from "node:fs/promises";

import { assertPlainObject } from "@goodstate/guards/assert-plain-object";
import type { Entries } from "@goodstate/sync-engine/connector";

import { FileMalformedError } from "./errors/file-malformed-error";

export class File {
	readonly #handle: FileHandle;

	constructor(handle: FileHandle) {
		this.#handle = handle;
	}

	/** Treats a blank file as an empty store. */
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

	/** Padding with spaces keeps the JSON valid between resizing and replacing the contents. */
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

	/** Append mode can override the requested write position. */
	async #write(bytes: Buffer, position: number): Promise<void> {
		let written = position;

		while (written < bytes.length) {
			const { bytesWritten } = await this.#handle.write(bytes, written, bytes.length - written, written);

			written += bytesWritten;
		}
	}
}
