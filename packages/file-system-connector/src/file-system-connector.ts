import type { FileHandle } from "node:fs/promises";

import { FifoQueue } from "@goodstate/queue/fifo-queue";
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import { File } from "./file";

/**
 * Loads and saves all roots in one JSON file.
 *
 * Use one writer per file. Await `flush()` and dispose the old engine before switching. A crash during an overwrite
 * can corrupt the file, so keep a backup.
 *
 * @example
 * import { constants, open } from "node:fs/promises";
 *
 * import { FileSystemConnector } from "@goodstate/file-system-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const file = await open("./my-app.json", constants.O_RDWR | constants.O_CREAT);
 * const sync = new SyncEngine(store, new FileSystemConnector(file));
 *
 * sync.onError((error) => console.error(error));
 * sync.connect();
 * await sync.ready();
 */
export class FileSystemConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #file: File;
	/** Reconnecting can overlap an unfinished save. */
	readonly #queue: FifoQueue = new FifoQueue();

	/**
	 * Leaves the file untouched until the engine connects.
	 *
	 * @param file Open for reading and writing. Your app must close it.
	 */
	constructor(file: FileHandle) {
		this.#file = new File(file);
	}

	/**
	 * Delivers all saved roots in one batch, or an empty batch for a blank file.
	 *
	 * @throws {FileMalformedError} If the file contains anything other than a JSON object or whitespace.
	 */
	public async open(signal: AbortSignal): Promise<void> {
		const saved = await this.#queue.add(() => this.#file.read());

		if (!signal.aborted) this.delegate?.connectorDidReceive(saved);
	}

	/**
	 * Rewrites the file, preserving roots outside the batch.
	 *
	 * @throws {FileMalformedError} If the file contains anything other than a JSON object or whitespace.
	 */
	public async send(entries: Entries): Promise<void> {
		await this.#queue.add(async () => {
			const saved = await this.#file.read();

			await this.#file.replace({ ...saved, ...entries });
		});
	}

	/** Leaves the file open and lets pending saves finish. */
	public close(): void {}
}
