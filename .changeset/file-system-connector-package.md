---
"@goodstate/file-system-connector": minor
---

Adds `@goodstate/file-system-connector`, whose `FileSystemConnector` persists a store to a file on disk in Node through a `SyncEngine`.

```ts
import { constants, open } from "node:fs/promises";

import { FileSystemConnector } from "@goodstate/file-system-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const file = await open("./my-app.json", constants.O_RDWR | constants.O_CREAT);
const sync = new SyncEngine(store, new FileSystemConnector(file));

sync.onError((error) => console.error(error));
sync.connect();
await sync.ready();
```

It loads the file when it connects and saves every change after that. Every save overwrites the file in place, so a crash during a save or a second engine on the same file can break it. Closing the file is up to your app.

The engine reports a `FileMalformedError` when the file isn't a JSON object. Import it from `@goodstate/file-system-connector/errors/file-malformed-error`. It extends `FileSystemConnectorError` from `@goodstate/file-system-connector/errors/file-system-connector-error`.
