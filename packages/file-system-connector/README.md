# @goodstate/file-system-connector

Connector that persists a store to a file on disk in [Node](https://nodejs.org/) through a sync engine.

## Installation

```sh
npm install @goodstate/file-system-connector @goodstate/sync-engine @goodstate/store @goodstate/schema
```

## Usage

Open the file with Node's [`open()`](https://nodejs.org/api/fs.html#fspromisesopenpath-flags-mode) and pass a `FileSystemConnector` with it to a `SyncEngine` from [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine). The engine starts idle, so add listeners, then call `connect()`. It loads the file into the store when it connects and saves every change after that.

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

These flags open the file for reading and writing, create it when it's missing and keep what's in it. Don't use `"w+"`, which empties the file, or `"a+"`, which can only add to its end on Linux and Windows. `open()` doesn't create missing directories.

To answer a write only once it's on disk, await `flush()` after the change. When you shut down, stop making changes, then await `flush()` before `dispose()` or `process.exit()`. Neither of them waits until your changes are saved, and `flush()` only waits for changes made before it. The connector never closes the file, so close it once the engine is done with it:

```ts
await sync.flush();
sync.dispose();
await file.close();
```

## Keeping the file safe

Every save reads the file, replaces the top-level properties that changed and writes it back. Loads and saves of one engine take turns, so you can call `reconnect()` while a save still runs. A second engine on the same file doesn't wait for them, so changes can get lost or the file can break, and you don't always get an error. Run one engine on each file at a time, in one process. To start a new one on the same file, stop the old one first, as on shutdown: stop making changes, await `flush()`, then call `dispose()`.

Don't delete, replace or empty the file while your app runs, for example to restore a backup. When it's deleted or replaced, saves keep going to the old file, and they're gone once your app closes it. When it's emptied, the next save writes only the properties that changed. You don't get an error in either case.

When another program changed or emptied the file, call `reconnect()`. It loads the file into the store and writes the whole state back.

Every save overwrites the file in place, so a crash or a power cut in the middle of a save can break the saved state. Keep a backup if you can't risk that. [`@goodstate/backup`](https://github.com/pchalupa/goodstate/tree/main/packages/backup) makes one from the running store.

On a full disk, the engine reports Node's own error to `onError`, stays connected and tries again with the next change. On macOS with APFS, the old state stays in the file. Other file systems aren't tested. Some, such as Btrfs and ZFS, need free space even to overwrite a file, so a full disk can break the saved state there.

## What the file holds

The file is one JSON object with an entry for each top-level property of the schema. It is the same object that `store.encode().data` returns and `store.merge` takes. Properties in the file that the schema doesn't declare stay untouched. Every save reads and writes the whole file, so its cost grows with the state.

An empty file means there is no saved state. If the file isn't a JSON object, the engine reports a `FileMalformedError` to `onError` and moves to `"disconnected"` without writing anything, so the file stays as it is. If another program breaks the file later, every save fails with the same error until the file is a JSON object again. Import the error from `@goodstate/file-system-connector/errors/file-malformed-error`. It extends `FileSystemConnectorError`.

Don't write entries by hand, because each one carries the metadata that merging needs. When one can't be decoded, the engine reports it to `onError`, connects anyway and overwrites the saved state with its own.
