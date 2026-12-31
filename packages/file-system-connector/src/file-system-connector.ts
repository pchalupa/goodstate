import type { FileHandle } from "node:fs/promises";

import { FifoQueue } from "@goodstate/queue/fifo-queue";
import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import { File } from "./file";

/**
 * Connector that persists entries as one JSON object in a file the app opened, and loads them back when it connects.
 *
 * Every save reads the whole file and overwrites it in place. Loads and saves of one connector take turns, but a second
 * connector on the same file doesn't wait for them and can break it. Await the old engine's `flush()` and dispose it
 * before you start a new one. A crash during a save can break the file too, so keep a backup when you can't risk that.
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
	/** Receiver of this connector's reports, set by the `SyncEngine` that drives it. */
	public delegate?: ConnectorDelegate;

	readonly #file: File;
	/** Queue for loads and saves, because the engine can reconnect while a save still runs. */
	readonly #queue: FifoQueue = new FifoQueue();

	/**
	 * Creates a connector without touching the file.
	 *
	 * @param file File opened for reading and writing, which no other connector uses. The connector never closes it.
	 */
	constructor(file: FileHandle) {
		this.#file = new File(file);
	}

	/**
	 * Reads the file and hands every saved root to `connectorDidReceive` in one batch, which is empty while the file is
	 * empty.
	 *
	 * @throws {FileMalformedError} When the file's content isn't a JSON object.
	 */
	public async open(signal: AbortSignal): Promise<void> {
		const saved = await this.#queue.add(() => this.#file.read());

		if (!signal.aborted) this.delegate?.connectorDidReceive(saved);
	}

	/**
	 * Reads the file again, puts the batch over the saved roots and replaces the content with all of them.
	 *
	 * @throws {FileMalformedError} When the file's content isn't a JSON object any more.
	 */
	public async send(entries: Entries): Promise<void> {
		await this.#queue.add(async () => {
			const saved = await this.#file.read();

			await this.#file.replace({ ...saved, ...entries });
		});
	}

	/** Does nothing, because a save in progress finishes by itself and closing the file is up to the app. */
	public close(): void {}
}
