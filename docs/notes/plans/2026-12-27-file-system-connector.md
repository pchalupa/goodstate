# File System Connector Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

> This plan replaces two earlier ones. The first built a single class that took a file handle for browsers and Node, the second a class for Node that took a path or an opened file. Petr narrowed it to the opened file on 2026-12-28, and the spec says why.

**Goal:** Ship `@goodstate/file-system-connector`, a connector that saves a store to one file on disk in Node, which the app opened.

**Architecture:** `FileSystemConnector` reads the file on connect and before every save, puts the batch over what it holds and replaces the content. It keeps nothing in memory. Its loads and saves take turns in a `FifoQueue` from the new package `@goodstate/queue`. One internal class, `File`, knows how to read the opened file and overwrite it in place.

**Tech Stack:** TypeScript 7, tsdown, Vitest 5 in the Node environment, `node:fs/promises`, Changesets.

**Spec:** [`docs/notes/specs/2026-12-27-file-system-connector-design.md`](../specs/2026-12-27-file-system-connector-design.md). Read it before any task.

## Global Constraints

- No type casts, no `any`, `if` over ternaries, no early returns, positive conditions first, no private helper with a single call site (except `#read` in `File`, which Petr wanted as the pair of `#write`), kebab-case file names, `#private` members, an explicit `public` on public members.
- Public API gets JSDoc: a one-line summary, what the signature can't carry, and an `@example` that starts with its import. Internal code gets at most a one-line summary, and there are no other comments.
- `exports` in `package.json` are generated. Edit `tsdown.config.ts`, then run `pnpm --filter @goodstate/file-system-connector build`.
- The package exports `FileSystemConnector` and its two errors, and no type of its own.
- Errors from Node pass through unchanged.
- The package starts at version `0.0.0`.
- Never `git commit` unless the user asks for it in the executing session.
- Each task ends green on the package's `test` and `ts:check`, and on `pnpm lint:check` and `pnpm format:check`.
- Text for people follows the `voice-profile` skill.

## Review Focus

- A state that shrinks: the end of the longer one must not stay in the file (Task 2).
- Text outside ASCII: lengths are bytes, not characters (Task 2).
- A file that another program breaks while the app runs: a save must reject and leave it alone (Task 3).
- An engine that is disposed right after a change: the save that already started finishes (Task 3).
- A load that starts during a save: it must return what that save writes (Task 3).

---

### Task 1: The queue

**Files:**

- Create: `packages/queue` with `src/fifo-queue.ts`, modeled on `packages/cache`, and `.changeset/queue-package.md`
- Modify: the `fixed` group in `.changeset/config.json`, `packages/file-system-connector/package.json`
- Test: `packages/queue/src/fifo-queue.test.ts`

**Interfaces:**

- Produces: `class FifoQueue` with `add<Result>(task: () => Promise<Result>): Promise<Result>`, exported as `@goodstate/queue/fifo-queue`. The package also got `BatchQueue` on 2026-12-31, for the sync engine's outbox.

- [x] **Step 1: Write the failing tests:** runs one task at a time in the order they were added. Resolves with the result of the task. Rejects with the error of a task that rejects or throws, and runs the task after it.
- [x] **Step 2: Run them and see them fail.**
- [x] **Step 3: Implement `FifoQueue`.** It keeps one promise that resolves once the last task has finished or failed, so a failure doesn't stop the queue.
- [x] **Step 4: Run them and see them pass,** then build and check that `exports` holds `./fifo-queue`.

### Task 2: The opened file

**Files:**

- Create: `packages/file-system-connector/src/file.ts`
- Test: `packages/file-system-connector/src/file.test.ts`

**Interfaces:**

- Produces: `class File` with `constructor(handle: FileHandle)`, `read(): Promise<Record<string, unknown>>` and `replace(entries: Entries): Promise<void>`. `FileHandle` is Node's own type. Tests open a real file and change single methods of its handle, such as `write`.

- [x] **Step 1: Write the failing tests:** reads the whole content wherever the file's position is, twice in a row. Replaces a longer and a shorter content, with text outside ASCII. After every `write` and `truncate` of a save, the file at the path parses to the old or the new content. Writes everything when each `write` takes only a part. Keeps the old content when the disk has no room. Ends with exactly the new content when `write` ignores the position and appends. Flushes last.
- [x] **Step 2: Run them and see them fail** because the module doesn't exist.
- [x] **Step 3: Implement `File`.** `replace` allocates `Math.max(size, length)` bytes of spaces, writes the ones the file is short of behind its content and truncates back when that fails, puts the text at the start, writes them from position 0, and truncates to `length`. When `stat()` then reports more than it wrote, it truncates to 0 and writes the text alone. It ends with `sync()`.
- [x] **Step 4: Run them and see them pass.**

### Task 3: The connector

**Files:**

- Create: `packages/file-system-connector/src/file-system-connector.ts`, `src/errors/file-malformed-error.ts`
- Modify: `packages/file-system-connector/tsconfig.json`, `tsdown.config.ts`, `package.json`
- Test: `packages/file-system-connector/src/file-system-connector.test.ts`

**Interfaces:**

- Consumes: `File` and `FifoQueue`.
- Produces: `new FileSystemConnector(file: FileHandle)` with Node's own `FileHandle`, and `new FileMalformedError(options?: ErrorOptions)`.

- [x] **Step 1: Write the failing tests** against real files: the contract from the spec's "Connecting" and "Saving", the table of situations, and the last three lines of the review focus.
- [x] **Step 2: Run them and see them fail.**
- [x] **Step 3: Implement the connector and its error.** Each connector has a `FifoQueue`. A load is one task in it, and a save's read and write are one task together.
- [x] **Step 4: Run them and see them pass,** then build and check that `exports` holds the main entry and two errors.

### Task 4: Docs, skills and release

**Files:**

- Modify: `packages/file-system-connector/README.md`, `.changeset/file-system-connector-package.md`, the `SKILL.md` of `goodstate-sync`, `goodstate-connector` and `goodstate-server`

- [x] **Step 1: Write the texts** for an opened file, and say what a crash, a deleted file and a second engine do to it.
- [x] **Step 2: Type-check and run every snippet.**

### Task 5: Verification

- [x] **Step 1: Run the repository's checks:** build, test, types, lint, format, spelling, unused code and changeset status.
- [x] **Step 2: Repeat the crash test** from the spec with the finished connector.
- [x] **Step 3: Run the README's snippets** in Node, Bun and Deno.
- [x] **Step 4: Break the code on purpose,** one place at a time, and see a test catch each break.
