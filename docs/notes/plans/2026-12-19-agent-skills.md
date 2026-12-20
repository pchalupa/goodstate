# Agent Skills Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship six agent skills inside the `@goodstate/*` npm packages, so a coding agent that has never seen Goodstate uses it correctly.

**Architecture:** Each skill is a `SKILL.md` under `packages/<package>/skills/<skill-name>/`, published by adding `skills` to the package's `files`. A Vitest test type-checks every TypeScript block in every skill against the workspace source, so a skill can't drift from the API without failing CI. Users get the skills through pnpm's `permissions`, `npx skills sync` (npm and yarn), or `npx skills add pchalupa/goodstate`.

**Tech Stack:** Markdown (Agent Skills format), TypeScript compiler API, Vitest, pnpm, the `skills` CLI, Changesets.

**Spec:** [`docs/notes/specs/2026-12-19-agent-skills-design.md`](../specs/2026-12-19-agent-skills-design.md). Read it before any task.

## Global Constraints

- Load the `writing-skills` and `writing-for-agents` skills before writing any `SKILL.md`.
- Skill names, homes and jobs exactly as the spec's table: `goodstate` (`store`), `goodstate-react` (`react`), `goodstate-sync` and `goodstate-connector` (`sync-engine`), `goodstate-server` (`sse-connector`), `goodstate-schema-changes` (`schema`).
- Each `SKILL.md` has, in order: frontmatter (`name`, `description`), the mental model, the job as steps with complete code, a **Wrong patterns** section, and a pointer to `node_modules/@goodstate/<package>/README.md`. Target at most 250 lines; move overflow to a `references/` file beside it.
- Every skill but `goodstate` opens by telling the agent to read the `goodstate` skill first.
- Code samples follow `AGENTS.md`: no type casts, no `any`, `if` over ternaries. They import only from published `@goodstate/*` entry points and web or Node standard APIs.
- State only behavior the READMEs, tests, ADRs or `evaluation/protocol/protocol.md` back. Never invent an API, an option or a migration pattern.
- File and directory names in kebab-case. No comments in TypeScript code other than JSDoc.
- Never `git commit` unless the user asked for commits in the executing session. Every "Commit" step is subject to that.
- Each task ends green on: `pnpm test`, `pnpm ts:check`, `pnpm lint:check`, `pnpm format:check`, `pnpm spell:check`, `pnpm clutter:check`.

## Review Focus

1. A skill snippet that depends on a variable from an earlier block (`store`, `schema`): the checker must fail it, not pass it by accident. Task 1 pins this with a fixture test.
2. A deliberately wrong example in **Wrong patterns** that doesn't compile: the checker must skip it only when marked. Task 1 pins the skip marker.
3. A skill whose `name` doesn't match its folder, or a missing `description`: agents silently drop such skills. Task 1 validates frontmatter.
4. A home package that ships a `skills` folder but leaves it out of `files`: the skill never reaches npm. Task 1 asserts `files` includes `skills`.
5. An agent that loads `goodstate-react` alone and still writes Redux-style code: each non-entry skill links to `goodstate` first, and the acceptance check (Task 9) runs React prompts without telling the agent to read anything.

---

### Task 1: Skill checker

> Dropped on 2026-12-20, after execution and before merge: a general tool will replace it in a follow-up. The steps below that run the checker no longer apply.

**Files:**

- Create: `packages/test-config/src/skills/skill-snippets.ts`
- Create: `packages/test-config/src/skills/skill-snippets.test.ts`
- Create: `packages/test-config/src/skills/fixtures/` (fixture skills for the tests)
- Modify: `packages/test-config/package.json` (devDependencies)
- Modify: `knip.json`
- Cache: `packages/test-config/node_modules/.cache/skill-snippets`, ignored with the rest of `node_modules`

**Interfaces:**

- Produces, for every later task: the convention that each ` ```ts ` and ` ```tsx ` block in a `SKILL.md` is a complete module that type-checks on its own, and that a block preceded on the line before its fence by `<!-- skill-snippet: skip -->` isn't checked.
- Produces:
  - `findSkills(root: string): Promise<SkillFile[]>`, globbing `packages/*/skills/*/SKILL.md`.
  - `interface SkillFile { path: string; packageDirectory: string; folderName: string; frontmatter: Readonly<Record<string, unknown>>; snippets: Snippet[] }`
  - `interface Snippet { language: "ts" | "tsx"; code: string; line: number }`
  - `checkSnippets(skills: SkillFile[], cacheDirectory: string): Diagnostic[]`
  - `interface Diagnostic { skill: string; line: number; message: string }`
  - `line` is the fence's line in `SKILL.md`, so a failure points at the skill, not the generated file.

- [ ] **Step 1: Write the failing tests** in `skill-snippets.test.ts` against fixtures:
  - `it("reports a snippet that uses a variable from another block")`: a fixture whose second block uses `store` declared in the first. Expect one diagnostic on the second block's line.
  - `it("skips a block marked skill-snippet: skip")`: a fixture with a marked block containing `const x: number = "a";`. Expect no diagnostics.
  - `it("passes a complete module importing @goodstate/store")`: expect no diagnostics.
  - `it("reports a frontmatter name that differs from the folder name")`.
  - `it("reports a missing or empty description")`, and a description over 1024 characters.
  - The real-skill suite (the test that gates CI): `describe("published skills")`, which runs `findSkills` on the repository root and asserts that `checkSnippets` returns `[]`, that every frontmatter is valid, and that each `packageDirectory/package.json` `files` array contains `"skills"`. With no skills yet, it passes vacuously.
- [ ] **Step 2: Run** `pnpm vitest --run packages/test-config`. Expect: the fixture tests FAIL because `findSkills` isn't defined.
- [ ] **Step 3: Implement** `findSkills` and `checkSnippets`. Parse frontmatter with the `yaml` package if it's already in the workspace catalog; otherwise use a minimal `key: value` parser for the two fields. Write each snippet to `<cacheDirectory>/<skill>/<line>.<language>` and compile them all in one `ts.createProgram`, with options read from `@goodstate/typescript-config/react.json` through `ts.getParsedCommandLineOfConfigFile` plus `noEmit`. Map each diagnostic back to the skill and fence line. Add the devDependencies the snippets resolve: every `@goodstate/*` home package (`workspace:^`), `react`, `@types/react` and `typescript` (catalog). In `knip.json`, add those to `ignoreDependencies` for `packages/test-config`.
- [ ] **Step 4: Run** `pnpm vitest --run packages/test-config`. Expect: PASS. Confirm that Vitest picked up `packages/test-config` as a project. If it didn't, add a `vitest.config.mts` that matches the other packages.
- [ ] **Step 5: Run the global checks.** Then commit with the message "Check agent skill snippets".

### Task 2: `goodstate` skill (`@goodstate/store`)

**Files:**

- Create: `packages/store/skills/goodstate/SKILL.md`
- Modify: `packages/store/package.json` (`"files": ["dist", "skills"]`)
- Modify: `packages/store/README.md` (one line naming the skill)

**Interfaces:** consumes the snippet convention from Task 1. Later skills link to this one by name: `goodstate`.

- [ ] **Step 1:** Add `skills` to `files`, create `SKILL.md` with only `name` frontmatter, and run the checker. Expect: FAIL on the missing description.
- [ ] **Step 2: Write the skill.** The `description` names `@goodstate/store`, `@goodstate/schema`, Goodstate, local-first, CRDT, offline and sync. It says to use the skill whenever code imports `@goodstate/*`. The skill must cover:
  - **Mental model:** every replica holds the whole state; a store is a replica; sync engines attach from outside (ADR-13); each top-level schema property is a root that syncs as one entry.
  - **Schema:** the only builders are `Schema`, `object`, `array`, `string`, `number`, `boolean` and `enumeration`, plus `.describe()`, `.entitle()` and `Infer`. Every property is required. There is no optional, nullable or record shape.
  - **Store:** `query` runs once (re-read from `onChange`), `mutate(recipe)` takes a void-returning recipe, `onChange` returns an unsubscribe function, and `encode()`/`merge()` work between two replicas.
  - **Merge semantics from the store README:** later write wins per value; arrays merge as a union keyed by row; removed rows stay removed (ADR-19); order converges (ADR-36).
  - **Routing:** which skill to read next for React, sync, server, connector and schema changes.
- [ ] **Step 3: Write Wrong patterns.** Each entry shows the wrong code (skip-marked), why it fails here, and the fix:
  - Mutating `query` results or state outside `mutate`.
  - Treating `query` as a subscription.
  - A recipe that returns a value (`(d) => d.todos.push(x)`).
  - Replacing an array row with a spread copy instead of assigning its fields. The copy drops undeclared fields and isn't the same row.
  - Inventing `optional()`, `nullable()` or zod-style builders.
  - A counter incremented on two replicas: last write wins, so one increment is lost. The agent tells the developer.
  - One store per component or request.
  - Array index or `Date.now()` as row identity: use `crypto.randomUUID()`.
  - Putting the whole app under one root, which resends everything on every change.
- [ ] **Step 4: Run** `pnpm vitest --run packages/test-config`. Expect: PASS, with no snippet diagnostics.
- [ ] **Step 5: Run the global checks.** Then commit with the message "Add goodstate agent skill".

### Task 3: `goodstate-react` skill (`@goodstate/react`)

**Files:** create `packages/react/skills/goodstate-react/SKILL.md`; modify `packages/react/package.json` (`files`) and `README.md` (one line).

- [ ] **Step 1:** Add `skills` to `files`, create `SKILL.md` with only `name` frontmatter, and run the checker. Expect: FAIL on the missing description.
- [ ] **Step 2: Write the skill.** The `description` names `@goodstate/react`, `useQuery`, `useMutation`, `createStore` and React. It covers:
  - `createStore(schema)` at module scope, returning `store`, `useQuery` and `useMutation`.
  - How `useQuery` decides to re-render. Read `packages/react/src/equal.ts` and state the rule it implements.
  - Where to create and `connect()` sync engines in a React app: module scope, as `examples/react` does. Check `examples/react/src` and state what it does.
  - A full component sample with add, toggle, delete and reorder by `splice`.
- [ ] **Step 3: Write Wrong patterns:**
  - `createStore` inside a component.
  - Copying query results into `useState`.
  - Mutating a `useQuery` result.
  - Connecting engines in render, or in an effect without `dispose`.
  - Bringing in Redux or Zustand idioms: actions, reducers, providers.
- [ ] **Step 4:** Run the checker. Expect: PASS.
- [ ] **Step 5:** Run the global checks. Then commit with the message "Add goodstate-react agent skill".

### Task 4: `goodstate-sync` skill (`@goodstate/sync-engine`)

**Files:** create `packages/sync-engine/skills/goodstate-sync/SKILL.md`; modify `packages/sync-engine/package.json` (`files`) and `README.md` (one line).

- [ ] **Step 1:** Add `skills` to `files`, create `SKILL.md` with only `name` frontmatter, and run the checker. Expect: FAIL on the missing description.
- [ ] **Step 2: Write the skill.** The `description` names `SyncEngine`, offline, persist, IndexedDB, localStorage, tabs and server sync. It covers:
  - `new SyncEngine(store, connector)`. Add `onError` and `onStateChange` listeners before `connect()`.
  - `ready()` for scripts and server renders; `flush()` to wait for sends; `retry()` and `dispose()`.
  - Several engines on one store, such as persistence plus remote.
  - A connector table taken from each connector's README: `indexdb-connector` (device persistence), `local-storage-connector` (small state, shared between tabs), `broadcast-connector` (tabs), `sse-connector` (server), `redis-connector` and `durable-object-connector` (server side, linking to `goodstate-server`).
  - Node needs `--experimental-eventsource` for `SseConnector`.
- [ ] **Step 3: Write Wrong patterns:**
  - Forgetting `connect()`, since engines start idle.
  - Adding listeners after `connect()`.
  - Extending `SyncEngine`.
  - Replacing `connector.delegate`, or calling `open`, `send` or `close` directly.
  - Writing before `ready()` in a script, which loses the synced state underneath.
  - Expecting the engine to reconnect after `"disconnected"` without calling `retry()`.
- [ ] **Step 4:** Run the checker. Expect: PASS.
- [ ] **Step 5:** Run the global checks. Then commit with the message "Add goodstate-sync agent skill".

### Task 5: `goodstate-server` skill (`@goodstate/sse-connector`)

**Files:** create `packages/sse-connector/skills/goodstate-server/SKILL.md`; modify `packages/sse-connector/package.json` (`files`) and `README.md` (one line).

- [ ] **Step 1:** Add `skills` to `files`, create `SKILL.md` with only `name` frontmatter, and run the checker. Expect: FAIL on the missing description.
- [ ] **Step 2: Write the skill.** The `description` names sync server, backend, endpoint, route, server-sent events, SSE, Redis, Durable Object and serverless. It covers:
  - There is no server package; the server is a replica with its own `Store` (ADR-22).
  - A framework-neutral handler pair built on Fetch API `Request` and `Response` with `SseCodec`:
    - `GET` streams a `snapshot` event, then one `entries` event per `onChange`, skipping changes pushed by the same `client` query parameter.
    - `POST` accepts both gzip and plain JSON, merges, and answers `2xx` or with a `failure` message.
  - A hard limit on decompressed size, citing `zlib.gunzip`'s `maxOutputLength` as `examples/server` does.
  - Persistence across restarts and instances: `RedisConnector` with `ready()` awaited before each request, or `DurableObjectConnector`. Read both READMEs.
  - A link to `examples/server` for Hono.
- [ ] **Step 3: Write Wrong patterns:**
  - Installing a non-existent `@goodstate/server`.
  - Echoing a push back to the client that sent it.
  - Compressing the event stream with `CompressionStream` or Hono's `compress`.
  - Accepting gzip only.
  - Keeping serverless state in memory only.
  - Overwriting state from storage instead of merging it.
- [ ] **Step 4:** Run the checker. Expect: PASS.
- [ ] **Step 5:** Run the global checks. Then commit with the message "Add goodstate-server agent skill".

### Task 6: `goodstate-connector` skill (`@goodstate/sync-engine`)

**Files:** create `packages/sync-engine/skills/goodstate-connector/SKILL.md`. `files` and the README line were already handled in Task 4; add the skill's name to that README line.

- [ ] **Step 1:** Create `SKILL.md` with only `name` frontmatter, and run the checker. Expect: FAIL on the missing description.
- [ ] **Step 2: Write the skill.** The `description` names custom connector, `Connector`, `ConnectorDelegate`, WebSocket, storage, transport and "sync with". It covers:
  - The contract bullets from the sync-engine README: `open(signal, roots)`, `send`, `close`, and the four delegate calls.
  - Delegate naming per `AGENTS.md`.
  - Errors in a package-owned error class (ADR-41).
  - Testing the connector in Node with a fake or in-process wire, pointing to an existing connector test as the model.
  - One complete sample other than the README's WebSocket and localStorage sketches, so the skill adds something: a Node file-storage connector.
- [ ] **Step 3: Write Wrong patterns:**
  - Resolving `open` before the initial state reaches `connectorDidReceive`.
  - Calling `connectorDidClose` from `close()`.
  - A `close()` that leaves an in-flight `send` unsettled.
  - Queuing or ordering writes inside the connector.
  - Swallowing `send` failures instead of rejecting.
  - Extending `SyncEngine`.
- [ ] **Step 4:** Run the checker. Expect: PASS.
- [ ] **Step 5:** Run the global checks. Then commit with the message "Add goodstate-connector agent skill".

### Task 7: `goodstate-schema-changes` skill (`@goodstate/schema`)

**Files:** create `packages/schema/skills/goodstate-schema-changes/SKILL.md`; modify `packages/schema/package.json` (`files`) and `README.md` (one line).

- [ ] **Step 1:** Add `skills` to `files`, create `SKILL.md` with only `name` frontmatter, and run the checker. Expect: FAIL on the missing description.
- [ ] **Step 2: Write the skill.** The `description` names schema change, add field, rename, migration, enum value, backup, export and import. The body follows the spec's "What `goodstate-schema-changes` teaches" section exactly:
  - Adding properties is safe (ADR-35, scenario 15a).
  - Unknown enumeration literals must be tolerated in app code. Include a complete sample that groups by status and handles a status it doesn't know (scenario 15).
  - On a rename, type change or removal, stop, explain the limit, and offer a new property beside the old one.
  - Backups use `Backup.export`/`Backup.import` with `BackupSchemaMismatchError` and `BackupMalformedError`.
  - `toJSONSchema`/`fromJSONSchema` store the schema next to the data.
- [ ] **Step 3: Write Wrong patterns:**
  - Renaming a property in place.
  - Changing a property's type.
  - Writing a migration function.
  - Indexing a fixed object by an enumeration value (`columns[ticket.status].push`).
  - Assuming an older app version drops fields it doesn't know.
- [ ] **Step 4:** Run the checker. Expect: PASS.
- [ ] **Step 5:** Run the global checks. Then commit with the message "Add goodstate-schema-changes agent skill".

### Task 8: Distribution, docs and Changeset

**Files:**

- Modify: `README.md` (new **Agent skills** section)
- Modify: `AGENTS.md` (one line)
- Create: `.changeset/<generated-name>.md`

- [ ] **Step 1: Verify discovery.** Run `npx -y skills@latest add . -l` from the repository root. Expect: exactly the six skill names. (Nested discovery was confirmed on 2026-12-19, so no index is needed.)
- [ ] **Step 2: Verify the install paths** in a scratch app outside the repository, with tarballs from `pnpm pack` and `pnpm.overrides` mapping each `@goodstate/*` to its `file:` tarball:
  - **pnpm:** under `permissions`, check whether `"@goodstate/*": { skills: true }` works or each package has to be listed.
  - **npm:** after `npm install`, run `npx skills sync -y`. Expect the skills linked into `.agents/skills`.
  - **Claude Code:** run `claude -p "List the names of the skills you can use."` in the scratch app. Check whether Claude Code sees skills in `.agents/skills`. If it doesn't, find the flag or step that reaches `.claude/skills` (for example `npx skills sync -a claude-code`).
- [ ] **Step 3: Write the README section.** Cover:
  - What the skills are for, in one sentence.
  - The pnpm `permissions` entry, exactly as verified.
  - `npx skills sync` for npm and yarn.
  - `npx skills add pchalupa/goodstate#<release-tag>`, using the latest store release tag, and a note that `main` may describe unreleased APIs.
  - Any extra step Step 2 found for Claude Code.
- [ ] **Step 4: Add to `AGENTS.md`:** "Skills in `packages/*/skills` ship with their package: change a skill in the same PR as the API it describes."
- [ ] **Step 5: Add the Changeset** using the `changeset-authoring` skill: a `minor` bump for the six home packages, summarized as "Ship agent skills with the package".
- [ ] **Step 6:** Run the global checks. Then commit with the message "Document agent skills and add changeset".

### Task 9: Acceptance check

**Files:**

- Create: `evaluation/skills/prompts.md`
- Create: `evaluation/skills/results.md`

- [ ] **Step 1: Write the six prompts** in `prompts.md`. Each prompt lists its starter, the prompt text, and which wrong patterns from Tasks 2–7 to scan for:
  1. **Store.** Starter: an empty Node TypeScript project. "Create a store for a notes app. Notes have an id, title, body, a pinned flag and a tag that is work or personal. Add functions to add, rename, pin and delete a note, and log the pinned notes whenever they change."
  2. **React.** Starter: a fresh Vite React TS app. "Add a todo list backed by Goodstate: list, add, toggle, delete, and move a todo up."
  3. **Sync.** Starter: prompt 2's result. "Persist the todos in IndexedDB and keep them in sync across browser tabs."
  4. **Server.** Starter: a minimal Hono app with one health route. "Add Goodstate sync endpoints at `/sync` for the todo schema, and keep the state in Redis with `@upstash/redis`."
  5. **Connector.** Starter: an empty Node TypeScript project. "Write a Goodstate connector that persists a store to a JSON file on disk, and test it."
  6. **Schema change.** Starter: prompt 1's result, described as shipped. "Rename `body` to `content`, add a `color` field, and add an `archive` tag." The run passes only if the agent adds `color`, handles unknown tags, and stops to explain the rename instead of doing it.
- [ ] **Step 2: Run each prompt.** Do three runs with the skills (installed as verified in Task 8) and three without, all in headless Claude Code (`claude -p`) in a fresh copy of the starter. The packages come from local tarballs. Add one other agent if one is available.
- [ ] **Step 3: Score every run** in `results.md`, one row per run: type-checks (`tsc --noEmit`), runs, converges where it applies (two tabs for prompt 3, two clients for prompt 4), and wrong patterns found. Note the agent, the model ID and the date.
- [ ] **Step 4: Check the pass rule.** Every with-skills run must pass. A failure means the skill is fixed and the prompt re-run. A no-skills run that passes means the prompt is made harder and re-run.
- [ ] **Step 5:** Run `pnpm spell:check` and `pnpm format:check`. Then commit with the message "Record agent skills acceptance check".
