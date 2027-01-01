# @goodstate/file-system-connector

## 16.0.0

### Minor Changes

- af521bb: Adds `@goodstate/file-system-connector`, whose `FileSystemConnector` persists a store to a file on disk in Node through a `SyncEngine`.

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

### Patch Changes

- fceb0c2: Shortens API summaries in editor hovers so examples and usage constraints are easier to find.
- 3e9441d: The README now starts with installation steps and a usage example you can try in your project.
- Updated dependencies [3eaa37a]
- Updated dependencies [3eaa37a]
- Updated dependencies [bfc80b5]
- Updated dependencies [af521bb]
- Updated dependencies [af521bb]
- Updated dependencies [af521bb]
- Updated dependencies [fceb0c2]
- Updated dependencies [3e9441d]
- Updated dependencies [bfc80b5]
  - @goodstate/guards@16.0.0
  - @goodstate/queue@16.0.0
  - @goodstate/sync-engine@16.0.0
