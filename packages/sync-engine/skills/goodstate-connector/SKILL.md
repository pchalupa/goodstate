---
name: goodstate-connector
description: Use when writing a custom Goodstate connector for `SyncEngine`, implementing `Connector` and `ConnectorDelegate` from `@goodstate/sync-engine/connector` over a WebSocket, file, database or other storage or transport, or when asked to make a store "sync with" a backend no existing connector covers.
---

# Goodstate connector

Read the `goodstate` skill first, and `goodstate-sync` for how an engine drives a connector. A connector is the one class you write to attach a `SyncEngine` to a new wire. Like a Yjs provider, it moves state between a replica and a transport. Unlike one, it never merges, queues or retries. Unlike a pull/push loop, it tracks no mutations, cookies or versions.

## Mental model

- **A connector moves batches of encoded entries and nothing else.** An entry is one root's whole state, and the `Entries` type is those entries keyed by root name. Entries are opaque: send what `send` receives and deliver what you stored, and a `JSON.stringify` round trip is fine. Don't decode, diff or pick roots.
- **The engine owns the rest.** It runs the connection lifecycle, sends one batch at a time, merges what you deliver, reports errors to `onError`, and pushes the full state after `open` resolves and after `connectorDidReconnect`.
- **Three methods and four delegate calls.** The engine sets `connector.delegate` and calls the methods. You call the delegate, and `this.delegate` may be unset, so use `this.delegate?.`.

  | Member                         | Your job                                                                                                                  |
  | ------------------------------ | ------------------------------------------------------------------------------------------------------------------------- |
  | `open(signal, roots)`          | Connect, hand the initial state to `connectorDidReceive`, then resolve. Reject when you can't connect.                    |
  | `send(entries)`                | Deliver one batch. Reject when it doesn't get through.                                                                    |
  | `close()`                      | End the connection without calling `connectorDidClose`, and settle every `send` in flight.                                |
  | `connectorDidReceive(entries)` | Report every batch that arrives, including the initial state. A batch the engine can't decode goes to `onError`.          |
  | `connectorDidReconnect()`      | Report that you reconnected or reloaded by yourself and delivered the state again. The engine then pushes its full state. |
  | `connectorDidFail(error)`      | Report a problem you recovered from. It goes to `onError`.                                                                |
  | `connectorDidClose()`          | Report that you gave up. The engine becomes `disconnected`.                                                               |

- `signal` aborts when the engine closes the connection, and the engine aborts it before it calls `close()`. `roots` names the schema roots, so a storage connector knows what to read. A network connector can ignore it. **Check `signal.aborted` first** in every callback that can fire after the connection closes, such as a socket `close`, a watcher or a timer. A late `connectorDidClose` or `connectorDidReceive` from a closed connection can leave the new one `disconnected`.
- A class the connector wraps gets its own delegate, named after the sender's event with `Did`, `Will` or `Should`, such as `redisDidReceive`. Use `Will` and return a promise when the sender waits for the work.

## Step 1: Write the connector

To persist a store to a file in Node, use `FileSystemConnector` from `@goodstate/file-system-connector`. The connector below is a worked example of the contract.

This one persists each root as a JSON file in a directory and delivers what other processes write there. Use it as `new SyncEngine(store, new FileConnector("./data"))`. Its errors are its own classes: a base class, one subclass per failure a caller can handle, and typed data in fields. If you publish it as a package, give each error its own subpath export, as Goodstate's packages do ([ADR-41](https://github.com/pchalupa/goodstate/blob/main/docs/decisions/ADR-41-give-each-package-its-own-error-classes.md)).

```ts
import { randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, watch, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

/** Base class of `file-connector` errors. */
export class FileConnectorError extends Error {
	public override readonly name: string = "FileConnectorError";
}

/** Raised when the file of a root can't be read or written. */
export class FileAccessError extends FileConnectorError {
	public override readonly name = "FileAccessError";
	/** Schema root whose file couldn't be read or written. */
	public readonly root: string;

	constructor(root: string, action: "read" | "write", cause: unknown) {
		super(`Failed to ${action} the file of "${root}".`, { cause });
		this.root = root;
	}
}

/** Persists each root as a JSON file in a directory and delivers what other processes write there. */
export class FileConnector implements Connector {
	public delegate?: ConnectorDelegate;
	private readonly directory: string;
	private signal?: AbortSignal;

	/** Creates a connector that keeps each root in `<directory>/<root>.json`. */
	constructor(directory: string) {
		this.directory = directory;
	}

	/** Watches the directory, then hands every saved root to `connectorDidReceive` in one batch. */
	public async open(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		this.signal = signal;

		await mkdir(this.directory, { recursive: true });
		void this.watch(signal, roots);

		const saved: Record<string, unknown> = {};

		for (const root of roots) {
			const entry = await this.read(root);

			if (entry !== undefined) saved[root] = entry;
		}

		if (!signal.aborted) this.delegate?.connectorDidReceive(saved);
	}

	/** Writes each root to its own temporary file and renames it over the saved one. */
	public async send(entries: Entries): Promise<void> {
		const signal = this.signal;

		for (const [root, entry] of Object.entries(entries)) {
			const path = this.path(root);

			const temporary = `${path}.${randomUUID()}.tmp`;

			try {
				await writeFile(temporary, JSON.stringify(entry), { signal });
				await rename(temporary, path);
			} catch (error) {
				await rm(temporary, { force: true });

				throw new FileAccessError(root, "write", error);
			}
		}
	}

	/** Does nothing, because aborting the `open` signal already stops the watcher and any write in flight. */
	public close(): void {}

	/** Delivers each root another process writes, and gives up when the watcher fails. */
	private async watch(signal: AbortSignal, roots: readonly string[]): Promise<void> {
		try {
			for await (const { filename } of watch(this.directory, { signal })) {
				const root = roots.find((name) => `${name}.json` === filename);

				if (root !== undefined) await this.deliver(root, signal);
			}
		} catch (error) {
			if (!signal.aborted) {
				this.delegate?.connectorDidFail(error);
				this.delegate?.connectorDidClose();
			}
		}
	}

	/** Reports a root another process wrote, or the failure to read it. */
	private async deliver(root: string, signal: AbortSignal): Promise<void> {
		try {
			const entry = await this.read(root);

			if (entry !== undefined && !signal.aborted) this.delegate?.connectorDidReceive({ [root]: entry });
		} catch (error) {
			if (!signal.aborted) this.delegate?.connectorDidFail(error);
		}
	}

	/** Reads the saved entry of a root, or `undefined` when none is saved. */
	private async read(root: string): Promise<unknown> {
		try {
			const entry: unknown = JSON.parse(await readFile(this.path(root), "utf8"));

			return entry;
		} catch (error) {
			if (error instanceof Error && "code" in error && error.code === "ENOENT") return undefined;

			throw new FileAccessError(root, "read", error);
		}
	}

	private path(root: string): string {
		return join(this.directory, `${root}.json`);
	}
}
```

- `open` reads every root before it resolves. A missing file is no state, and a corrupt one rejects `open`: resolving would let the engine's first push overwrite it.
- The watch starts before the reads so a write between the two isn't missed. `RedisConnector` awaits its `subscribe` first, but `fs.promises.watch` starts on its first `next()`, so this narrows the gap without closing it. Your own writes come back through the watch, and merging an entry twice is harmless.
- `send` passes `signal` to `writeFile`, so the engine closing the connection aborts a write in flight. `close()` has nothing left to do. Each write goes to a uniquely named temporary file that is renamed over the saved one, so an aborted write leaves the saved file intact and concurrent writers don't share a temporary file. Each write replaces a whole root file, so two processes writing the same root race, and a process that `flush()`es and exits can lose its write to a concurrent writer.

## Step 2: Test it

How to test depends on the transport. Use a fake or in-process version of it, never a real service. Whatever the transport, connect a `SyncEngine` to the connector and check the contract through it: a second replica sees what the first saved once `ready()` resolves, an edit reaches the wire, and nothing fires after `dispose()`.

## Wrong patterns

**Resolving `open` before the initial state reaches `connectorDidReceive`.**

```ts
public async open(): Promise<void> {
	this.socket = new WebSocket(this.url);
	this.socket.onmessage = (event) => this.delegate?.connectorDidReceive(JSON.parse(event.data));
}
```

`open` resolving is what connects the engine, so `ready()` resolves with an empty store, and the engine pushes its default state before the saved one arrives. A storage connector that does this overwrites what it saved. Resolve after the first `connectorDidReceive`, or after the reads in Step 1.

**Calling `connectorDidClose` from `close()`.**

```ts
public close(): void {
	this.socket?.close();
	this.delegate?.connectorDidClose();
}
```

The engine calls `close()` itself when it disconnects, is disposed or reconnects. `connectorDidClose` tells it the connection failed, so `reconnect()` closes the old connection, opens a new one and then ends `disconnected`. Release resources in `close()`. Call `connectorDidClose` only when the connection ends by itself, such as a socket `close` the engine didn't cause (`!signal.aborted`).

**A `close()` that leaves a `send` in flight unsettled.**

```ts
public send(entries: Entries): Promise<void> {
	return new Promise((resolve) => {
		this.acknowledge = resolve;
		this.socket?.send(JSON.stringify(entries));
	});
}
```

The engine sends the next batch only after the last one settles, so an acknowledgement that never comes blocks every send on the next connection, and `flush()` never resolves. Keep `reject` as well, call it from `close()`, or pass the `signal` from `open` to the request, as `SseConnector` does with `fetch`.

**Queuing or ordering writes inside the connector.**

```ts
public send(entries: Entries): Promise<void> {
	this.queue = this.queue.then(() => this.write(entries));

	return this.queue;
}
```

The engine never calls `send` while a batch is unsettled, and each batch already holds only the newest entry of each root. A second queue adds latency, and one failed write leaves `this.queue` rejected, so every later `send` rejects too. Write the batch directly: `await this.write(entries)`.

**Swallowing `send` failures instead of rejecting.**

```ts
public async send(entries: Entries): Promise<void> {
	try {
		await this.write(entries);
	} catch (error) {
		this.delegate?.connectorDidFail(error);
	}
}
```

A resolved `send` tells the engine the batch is delivered, so it drops those roots until they change again or the engine reconnects, and `flush()` resolves for data that isn't saved. Let the error reject. The engine reports it once, stays connected and sends the roots again with the next change, `flush()` or connection. `connectorDidFail` is for a problem the connector recovered from.

**Extending `SyncEngine`.**

```ts
class FileSync extends SyncEngine {
	public override connect(): void {
		super.connect();
		this.watchDirectory();
	}
}
```

The engine isn't a base class. Put the transport in a `Connector`, as `goodstate-sync` says.

## Full API

Read `node_modules/@goodstate/sync-engine/README.md`, and the README of each connector package for another model.
