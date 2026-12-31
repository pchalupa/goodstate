# File system connector

## Intent

Goodstate can save a store to IndexedDB, `localStorage`, Redis and a Durable Object. It can't save one to a file, so a Node process has no persistence unless it runs Redis. The example server, `examples/node` and `examples/agent` keep their state in memory and lose it on restart.

This change adds a connector that saves a store to one file on disk and loads it back on connect. The reader is an app developer who wants a store kept in a file they can copy, back up or inspect.

## Goals

1. One class, `FileSystemConnector`, with one argument: a file the developer opened with Node's `open()`.
2. Connecting loads the file. Every change after that is saved.
3. A process that dies in the middle of a save keeps the state, as far as writing in place allows.
4. The connector never overwrites a file it couldn't parse.

## Non-goals

- Browsers. The origin private file system (OPFS, a file system each site gets from the browser) gets a package of its own if we build one. See the last section.
- Creating, replacing or closing the file. All of that is the app's job, because the app opened it.
- Several engines on one file at the same time, in one process or in several. Their saves can overlap and break it.
- A file made for people to edit. `@goodstate/backup` writes one to read.
- Moving any example or the evaluation harness to this connector.

## Anti-goals

- A save that leaves an empty file behind when the process is killed or exits. An empty file looks like a store that was never saved.
- A connector that closes a file the app opened.
- A connector that merges or retries. The engine owns both.

## Constraints

- **The connector contract** ([`connector.ts`](../../../packages/sync-engine/src/connector.ts)). `open(signal, roots)` delivers the saved state and then resolves. `send(entries)` gets only the roots a change touched, one batch at a time. Entries are opaque. `close()` must not report a closed connection.
- **Repository rules** ([`AGENTS.md`](../../../AGENTS.md)): no type casts, no `any`, `if` over ternaries, kebab-case files, JSDoc on public API, `exports` generated from `tsdown.config.ts`, a changeset, skills changed in the same PR, and no `git commit` unless asked.
- **Names and errors** follow [ADR-40](../../decisions/ADR-40-name-base-classes-after-their-family-noun.md) and [ADR-41](../../decisions/ADR-41-give-each-package-its-own-error-classes.md).

Platform facts, each checked on 2026-12-28 with Node 26.11.1 on macOS unless it names a source:

- The file `open()` from `node:fs/promises` returns has no path. The connector can't put a temporary file beside it or rename one over it.
- Its `readFile()` starts at the current position, so a second call returns nothing. `read()` and `write()` with a position always work from the start.
- It stays open and writable when someone deletes or replaces the file. Saves go through without an error, and what they wrote is gone once the app closes it.
- `"r"` can't write, `"a"` can't read, `"r+"` needs an existing file, and `"w+"` empties the file when it opens. `O_RDWR | O_CREAT` creates a missing file, keeps an existing one and writes anywhere.
- `"a+"` creates and keeps too, but on Linux "positional writes do not work when the file is opened in append mode" (Node's documentation). On Windows such a file can't be trimmed either, going by libuv's source.
- Every call the connector uses behaves the same in Bun 1.4.2 and Deno 2.9.6, with one exception. Bun's flush doesn't reach the disk on macOS, so a confirmed save was gone in 6 of 6 copies.

I ended a process that saved without pause 1,200 times per way of saving, half of them by `SIGKILL` and half by `process.exit()`, with states of 0.1 and 3 MB:

| How a save writes                                                               | State lost   |
| ------------------------------------------------------------------------------- | ------------ |
| To a temporary file, then rename it over the file                               | 0 of 1,200   |
| Into the opened file: empty it, then write                                      | 331 of 1,200 |
| Into the opened file: write the new content padded to the old length, then trim | 0 of 1,200   |

Every loss was an empty file, because the process ended between emptying the file and writing it.

The connector broke the file in 2 of 28,800 more runs, one of them among the last 7,200 with the finished code. Both times a `SIGKILL` ended the process while it saved 3 MB. All 14,400 runs with 0.1 MB kept the state. A review run at 25 MB left a valid file that mixed two states in 1 of 600.

## Approaches

### One package or two

| Approach                                                        | Trade-off                                                                                                                                                                                                           |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. One class that takes a file handle**, for browser and Node | One name to learn. But only the browser has a handle of that shape, so Node needs a class made to look like one, and Node carries locks and merging that only browser tabs need. The first version of this package. |
| **B. One package with an entry per platform**                   | Same short calls as C. But nothing fits the main entry, and the package mixes DOM and Node types.                                                                                                                   |
| **C. A package per platform**                                   | Each package takes what its platform already has. Every other connector has its own package too. About 25 lines of parsing exist twice, and nobody can plug in a handle of their own making.                        |

**Chosen: C**, by Petr on 2026-12-28. This package is the one for Node. The browser is "something to explore".

### What an app passes

| Approach                | Trade-off                                                                                                                                                                                                                                                      |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Only a path**         | Always safe, because every save can go through a rename, and a deleted file comes back with the next save. The developer can't decide how the file is opened.                                                                                                  |
| **Only an opened file** | The smallest API. The developer decides how the file is created, opened and closed, and it keeps its owner, group, access control list and hard links. But it can only be overwritten in place, so a crash can break it, and nobody notices when it's deleted. |
| **Either**              | One argument with two ways to save behind it, so twice the code to test and to explain. The second version of this package.                                                                                                                                    |

**Chosen: only an opened file**, by Petr on 2026-12-28.

### How to overwrite the file (my call)

| Approach                                               | Trade-off                                                                                                                                                                                                                                 |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Empty it, then write**                               | The fewest steps, and it works with every flag. A process that ends in between leaves an empty file.                                                                                                                                      |
| **Append every save as a new line**                    | A half-written last line can be skipped, so even a power cut costs one save. But the file grows, it isn't one JSON object any more, and making it smaller again has the first problem.                                                    |
| **Make room with spaces, write over it, then trim it** | The file holds one whole JSON object after every step, and a full disk is noticed before anything is overwritten. Only a crash inside one write can break it. It needs a second way for a file opened with `"a+"` on Linux.               |
| **Write a second copy behind it first**                | One of the two copies is always whole, so even a power cut costs nothing. But every save writes everything twice and flushes three times, about 10 ms instead of 4 for a small state on this Mac, and loading has to find the right copy. |

**Chosen: the third.** A crash rarely hits the moment that matters, and the README tells people to keep a backup. The fourth is the next step for anyone who needs more, and it wouldn't change the API.

### Where the other roots come from

`send()` gets only the roots that changed, but a save writes the whole file. The other roots have to come from somewhere.

| Approach          | Trade-off                                                                                                                                                                                                                                                                                                                      |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **From memory**   | The connector reads the file once, on connect, and keeps every saved root. A file someone empties or breaks is whole again after the next save, but so is one that someone changed on purpose. Takes about 6 MB for a file of 7.5 MB.                                                                                          |
| **From the file** | Read before every save. The connector keeps nothing, and what another program wrote to other roots stays. But a save took 31 ms instead of 20 at 7.5 MB. When another program empties the file, the next save writes only the roots it changed. When something breaks the file, every later save fails until someone fixes it. |

**Chosen: from the file**, by Petr on 2026-12-28.

### Loads and saves that overlap

One engine sends one save at a time. But it doesn't wait for a save before it loads the file again on `reconnect()`, and a second engine on the same file doesn't know about the first one's saves.

| Approach                    | Trade-off                                                                                                                                                                                                                                                              |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No queue**                | No code. But a `reconnect()` within 0.2 ms of a save got a false `FileMalformedError` in 45 of 24,000 runs on a busy machine.                                                                                                                                          |
| **A queue per connector**   | Loads and saves of one engine never overlap, and none of 5,400 reconnects during a save failed. Costs one private field and two calls to it. A new engine on the same file doesn't wait for the old one, so the app has to await `flush()` and call `dispose()` first. |
| **A queue per opened file** | A new engine on the same opened file waits for the old one too. But all connectors have to share a static `WeakMap` for that, and it still can't cover a second process or a second `open()` of the same file.                                                         |

**Chosen: a queue per connector**, by Petr on 2026-12-30. The day before, the queue was shared per opened file.

The queue is `FifoQueue` from [`@goodstate/queue`](../../../packages/queue/README.md), a new package next to `@goodstate/cache`. Petr wanted it in a package of its own and plans to add a queue that runs the newest task first (LIFO) there later. Since 2026-12-31 it also has `BatchQueue`, which the sync engine's outbox uses. `FifoQueue` holds on to the result of the last task until the next one. For a load that is the whole state, but the engine saves right after every load, so it doesn't stay in memory.

A new engine on the same file gets the last edit only when the app awaited `flush()` before `dispose()`. All 600 runs that did kept it. Of 600 runs that didn't, 548 lost it and 52 broke the file, and no engine reported an error. Two engines that saved at once broke the file in 67 of 102 runs on the same opened file, in 108 of 200 with a second `open()` and in 36 of 100 with a second process. The README tells people to run one engine on each file at a time, and how to start a new one.

## Design

### Package

`packages/file-system-connector`, published as `@goodstate/file-system-connector`: "Connector that persists a store to a file on disk in Node".

| Entry                                  | Exports                              |
| -------------------------------------- | ------------------------------------ |
| `.`                                    | `FileSystemConnector`                |
| `./errors/file-system-connector-error` | `FileSystemConnectorError`, the base |
| `./errors/file-malformed-error`        | `FileMalformedError`                 |

```ts
const file = await open("./todos.json", constants.O_RDWR | constants.O_CREAT);

new SyncEngine(store, new FileSystemConnector(file));
```

The argument's type is Node's own `FileHandle` from `node:fs/promises`. The package exports no type of its own.

### File format

One UTF-8 JSON object with an entry per root: `{ "<root>": <entry> }`. It is what `store.encode().data` returns and `store.merge` takes, written compact and without a wrapper. Roots the schema doesn't declare stay in the file.

### Connecting

1. Wait for a save that still runs, then read the whole file.
2. Parse it. Text that is empty or only whitespace is no state. Anything else that isn't a JSON object rejects with `FileMalformedError`, so the engine never pushes over it.
3. Unless `signal` aborted, hand all of it to `connectorDidReceive` in one batch. The engine ignores roots the schema doesn't declare, and an empty batch is fine.

### Saving

1. Read the file and parse it as on connect. When it isn't a JSON object any more, reject with `FileMalformedError` and leave it alone.
2. Put the batch over what it holds and replace the content.

Both steps are one task in the queue, so a load that starts during a save gets what that save writes.

The engine pushes its full state whenever it connects, so every start writes the file once. When nothing changed, that puts the same bytes over the same bytes, so a crash in the middle changes nothing: 1,200 of 1,200 scripts that exited during that write left the file as it was.

A failed save rejects. The engine reports the error and sends the roots again with the next change.

`close()` does nothing. A save in progress finishes by itself, and the connector's next load waits for it.

### The file

- It is read and written from its start, wherever its position is.
- Each connector has its own queue for loads and saves. One that fails doesn't stop the next one.
- A save writes spaces behind the content until there is room for the new one. When the disk has no room, it trims them again and the old content stays. Then it writes the new content over the old, padded to the old length, trims the file to size and flushes it. Spaces after the object don't change the JSON.
- When the file grew by more than was written, the system appended instead, as Linux does with `"a+"`. The save then empties the file and writes again. A crash in that moment loses the state, and on Windows the file can't be emptied at all, so the README tells people not to use that flag.
- A crash or a power cut can stop a write halfway. That leaves broken JSON, which the next start reports as a `FileMalformedError`, or now and then valid JSON that mixes the old state with the new one. The README says so and points to `@goodstate/backup`.
- The app opens the file and closes it, after `flush()` and `dispose()`.

### Errors

| Error                      | Raised when                             | What it carries                                    |
| -------------------------- | --------------------------------------- | -------------------------------------------------- |
| `FileSystemConnectorError` | Base class.                             | Nothing                                            |
| `FileMalformedError`       | The file's content isn't a JSON object. | The reason as its `cause`, such as a `SyntaxError` |

Node's own errors, such as `ENOSPC` or `EIO`, go through unchanged.

| Situation                                                  | What the app sees                                                                                                                                                       |
| ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| The file is empty                                          | Connects with no saved state. The first save writes the file.                                                                                                           |
| It isn't a JSON object, on connect                         | `onError` gets `FileMalformedError`, the engine is `disconnected`, and the file is untouched.                                                                           |
| A root's entry can't be decoded                            | The engine reports it to `onError`, merges none of the batch, connects, and saves its own state over every root the schema declares. It does this with every connector. |
| A save fails                                               | `onError` gets Node's error, the engine stays `connected`, and the next change saves again. On APFS, a full disk leaves the old state in the file.                      |
| The app closed the file, or opened it without write access | `onError` gets an error with the code `EBADF` for every save.                                                                                                           |
| Two engines use the file, or a disposed one still saves    | Changes can get lost or the file can break. The engine that reads a broken file next reports a `FileMalformedError`.                                                    |
| Someone deletes or replaces the file                       | Nothing. The connector keeps writing to the old one, and those saves are gone once the app closes it.                                                                   |
| Someone empties the file                                   | Nothing. The next save writes only the roots it changed, and the others are missing after a restart.                                                                    |
| Someone breaks the file                                    | `onError` gets `FileMalformedError` for every save, the engine stays `connected`, and the file is untouched.                                                            |
| Someone changes another root in the file                   | It stays as they wrote it. The store gets it when the engine connects again.                                                                                            |

### Tests

Vitest against real files in a temporary directory. On top of the contract: reading wherever the position is, whole JSON after every step of a save, a full disk, a write that takes several calls, a file opened with `"a+"` whose writes ignore the position, a save that fails, a file the app closed, a file another program broke or changed, a reconnect after such a change, a load during a save, and a file that stays open after `dispose()`.

Before the work is called done, the crash and full disk runs are repeated with the finished connector, and the README's snippets run in Node, Bun and Deno.

### Docs, skills and release

- `README.md`: how to open and close the file, how to keep it safe, and what it holds.
- [`goodstate-sync`](../../../packages/sync-engine/skills/goodstate-sync/SKILL.md), [`goodstate-connector`](../../../packages/sync-engine/skills/goodstate-connector/SKILL.md), [`goodstate-server`](../../../packages/sse-connector/skills/goodstate-server/SKILL.md) and the root `README.md` name the connector as the way to keep a Node server's state on disk.
- A `minor` changeset that introduces the package, another one for `@goodstate/queue`, and a `patch` for each package whose skill changes. Both new packages start at `0.0.0` in the `fixed` group.

## Later: the browser

The first version of this package worked in browsers. It took a `FileSystemFileHandle`, kept a Web Lock per file and merged what other tabs saved. What we learned, for whoever picks it up:

- **The browser's handle is the opened file, and it's safe.** `createWritable()` shows its content only on `close()`, so there is no padding to do. Safari has it since 26.
- **Safari loses changes when the page goes away.** While WebKit waits for the next page, it refuses to read files with a `NotReadableError`, and a save that merges reads first. A link whose click handler changed the store lost the change 20 of 20 times. `IndexDbConnector` kept it 20 of 20 times. Awaiting `flush()` before the app navigates fixes it, and a microtask doesn't. Apps that route in the browser aren't affected.
- **A file is faster than IndexedDB for large states, but not always.** Loading 3 MB took 19 ms instead of 26 in Chromium and 16 instead of 26 in WebKit. Saving took 14 ms instead of 6 in Chromium and 6 instead of 15 in WebKit. At 0.1 MB there is no real difference.
- **A name would beat a handle.** A handle rejects with `NotFoundError` once its file is deleted, and only a new one helps. A connector that looks the file up by name brings it back with the next save, and it can report refused storage to `onError`.
- **`lastModified` can't show who wrote last.** WebKit rounds it to whole seconds.
- Firefox is unchecked, because its Playwright build doesn't start on this machine.
