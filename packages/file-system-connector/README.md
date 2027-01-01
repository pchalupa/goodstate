# @goodstate/file-system-connector

Persist a store to a JSON file in Node.js.

**Use one engine per file across all processes.** Each save overwrites the file in place. Concurrent writers or a crash can corrupt it. Keep a [backup](https://github.com/pchalupa/goodstate/tree/main/packages/backup) if the state matters.

## Installation

```sh
npm install @goodstate/file-system-connector @goodstate/sync-engine @goodstate/store @goodstate/schema
```

## Usage

Create the parent directory first. [Open](https://nodejs.org/api/fs.html#fspromisesopenpath-flags-mode) the file for reading and writing, creating it only if missing. `"w+"` empties an existing file. `"a+"` can force append-only writes on Linux and Windows.

```ts
import { constants, open } from "node:fs/promises";

import { FileSystemConnector } from "@goodstate/file-system-connector";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });
const store = new Store(schema);
const file = await open("./todos.json", constants.O_RDWR | constants.O_CREAT);
const sync = new SyncEngine(store, new FileSystemConnector(file));

sync.onError((error) => console.error(error));
sync.connect();
await sync.ready();
```

The store now includes saved todos. After a change, await `sync.flush()` before acknowledging the write.

## Shut down or switch engines

Stop making changes first. `flush()` only waits for earlier edits. Neither `dispose()` nor `process.exit()` waits for pending writes. Your app owns the file handle.

```ts
await sync.flush();
sync.dispose();
await file.close();
```

## Keeping the file safe

- Stop the engine before replacing, deleting or emptying the file. An open handle keeps writing to the old file after replacement or deletion. After truncation, the next save writes only changed roots.
- If another program edited or emptied the same open file, call `sync.reconnect()` to reload it and write the full merged state. Loads and saves on one engine take turns.
- Each save reads and rewrites the entire file. Cost grows with file size.

## What the file holds

An empty file means no saved state. Otherwise the file holds `store.encode().data`, one encoded entry per root. Unknown roots stay untouched. Hand edits can break the metadata needed to merge.

| Failure                              | Result                                                                                                                            |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Malformed JSON or a non-object value | `FileMalformedError`. On open, the engine disconnects without writing. Later saves fail until the file holds a JSON object again. |
| A saved entry cannot be decoded      | The engine reports the error, connects and overwrites saved state with local state.                                               |
| Full disk                            | Node's error reaches `onError`. The engine stays connected and retries on the next change.                                        |

Import `FileMalformedError` from `@goodstate/file-system-connector/errors/file-malformed-error`. It extends `FileSystemConnectorError`.

Full-disk tests on macOS with APFS preserved the old state. Other file systems are untested. Btrfs and ZFS can require free space even for overwrites.
