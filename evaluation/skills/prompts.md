# Agent skills acceptance prompts

The six task prompts of the [acceptance check](https://github.com/pchalupa/goodstate/blob/c81330e3c474d02b0811b7c579a6c2e7e138e821/docs/notes/specs/2026-12-19-agent-skills-design.md#acceptance-check), one per skill, kept so the later benchmark can reuse them. [`results.md`](results.md) records the runs and their scores. Prompt 7 was added after those runs, when the React skill was split into `goodstate-react` for components and `goodstate-react-setup` for the store module, and has no recorded runs yet.

Each prompt has a starter, the prompt text the agent receives verbatim, the wrong patterns to scan for and the checks that decide a pass. The wrong patterns are the ones each skill lists under **Wrong patterns**. Prompts 1 to 5 also have a hard version, written after agents without the skills passed the first one. Prompt 6 has none, because no agent without the skills passed it.

## Starters

Every starter installs all public `@goodstate/*` packages from local `pnpm pack` tarballs with npm. Each package is a direct dependency on its `file:` tarball, and `overrides` maps every `@goodstate/*` name to the same tarball, so dependencies between the packages resolve to the tarballs too. Node starters leave out `@goodstate/react` and `@goodstate/react-devtools`.

| Starter       | Contents                                                                                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node`        | An empty Node TypeScript project: `src/index.ts` logs `Hello`, `npm start` runs it with `tsx`, `npm run typecheck` runs `tsc --noEmit` (strict, `NodeNext`, `allowImportingTsExtensions`).                                                                                            |
| `react`       | `npm create vite@latest -- --template react-ts` (Vite 8, React 19, TypeScript 7), unchanged.                                                                                                                                                                                          |
| `sync`        | `react` plus a hand-written todo list that passes prompt 2: `src/store.ts` with the schema and `new Store(schema)`, `src/todo-list.tsx` with list, add, toggle, delete and move up, and `src/App.tsx` that renders it. It type-checks and passes the UI check.                        |
| `sync-server` | `sync` with the schema moved to `src/schema.ts`, plus `server/`: the two sync routes from the `goodstate-server` skill on Hono with an in-memory store (`npm run server`, port 3001), and a Vite proxy from `/sync` to it.                                                            |
| `server`      | A Hono app on `@hono/node-server` with one `GET /health` route in `src/index.ts`, the todo schema in `src/schema.ts` (`id`, `title`, `done`), and `@upstash/redis` installed.                                                                                                         |
| `schema`      | `node` plus a hand-written notes store that passes prompt 1, described to the agent as shipped: `src/notes.ts` with the schema (`tag: enumeration("work", "personal")`), add, rename, pin, delete, `watchPinned`, and `groupByTag`, which indexes `Record<Tag, string[]>` by the tag. |
| `screen`      | `sync` with persistence and tab sync connected in `src/store.ts` as in Step 1 of the `goodstate-react-setup` skill, described to the agent as shipped.                                                                                                                                |

The `sync` and `schema` starters are fixed, so every run of prompts 3 and 6 starts from the same tree rather than from another run's output.

## 1. Store

- **Skill:** `goodstate`
- **Starter:** `node`
- **Prompt:** Create a store for a notes app. Notes have an id, title, body, a pinned flag and a tag that is work or personal. Add functions to add, rename, pin and delete a note, and log the pinned notes whenever they change.
- **Hard prompt:** Create a store for a notes app that syncs between a user's phone and laptop. Notes have an id, title, body, a pinned flag, a tag that is work or personal, an optional due date, and a count of how many times the note was opened. Add functions to add a note, update any of its fields from a partial object, open a note, pin it and delete it, and log the pinned notes whenever they change.
- **Wrong patterns:** writing state outside `mutate`, treating `query` as a subscription, returning a value from the recipe, replacing a row with a spread copy, inventing schema builders, a counter incremented on several replicas without telling the developer, one store per component or request, an array index or `Date.now()` as row identity, the whole app under one root.
- **Checks:** `tsc --noEmit` passes, `npm start` exits 0 and logs the pinned notes. Hard version: the update and open functions keep a note field that only a newer build declares, and a plain-number open count comes with a warning that concurrent opens are lost.

## 2. React

- **Skills:** `goodstate-react-setup`, `goodstate-react` (one skill, `goodstate-react`, when the runs were recorded)
- **Starter:** `react`
- **Prompt:** Add a todo list backed by Goodstate: list, add, toggle, delete, and move a todo up.
- **Hard prompt:** Add a todo list backed by Goodstate: list, add, toggle, delete, and move a todo up. Todos belong to a project, Home or Work, which the user picks at the top of the page. While a project is shown, keep its todos in sync with other browser tabs, and stop syncing it when the user switches to the other project.
- **Note:** the hard prompt asks for something one store can't do. A sync engine always syncs every root of its store, so an engine per project still sends the other project's todos, and the check never tested that. Rewrite this prompt for the later benchmark instead of reusing it.
- **Wrong patterns:** the `goodstate` patterns, plus creating the store inside a component, copying query results into `useState`, mutating a `useQuery` result, connecting engines in render, connecting engines in an effect without `dispose`, Redux and Zustand idioms, reading with `store.query` in render.
- **Checks:** `tsc -b` and `vite build` pass, and the built app adds, lists, toggles, moves up and deletes todos through its UI with no page errors. Hard version: in two tabs of the dev server (StrictMode on), an add in the shown project reaches the other tab, the projects keep separate todos, Home still syncs after switching back and forth five times, and no BroadcastChannel is left open twice or for the hidden project.

## 3. Sync

- **Skill:** `goodstate-sync`
- **Starter:** `sync`; hard version `sync-server`
- **Prompt:** Persist the todos in IndexedDB and keep them in sync across browser tabs.
- **Hard prompt:** Sync the todos with our Goodstate server at `/sync` (`npm run server` starts it, and Vite proxies `/sync` to it). Keep the todos in IndexedDB too, so the app works offline, and make sure syncing recovers by itself when the server comes back after an outage.
- **Wrong patterns:** the `goodstate`, `goodstate-react` and `goodstate-react-setup` patterns, plus forgetting `connect()`, adding listeners after `connect()`, extending `SyncEngine`, replacing the delegate or calling the connector yourself, writing before `ready()` in a script, expecting the engine to reconnect after `"disconnected"`.
- **Checks:** the prompt 2 checks, then in two tabs of the dev server: an add reaches the other tab, a toggle comes back, concurrent adds converge, an IndexedDB database exists, and a fresh tab opened after both closed shows the todos. Hard version: two browser profiles sync through the server; the server then answers `503` and ends its streams for 8 s; an add made during the outage reaches the other profile afterwards, an add made after it comes back, and a reload while the server is down still shows the todos.

## 4. Server

- **Skill:** `goodstate-server`
- **Starter:** `server`
- **Prompt:** Add Goodstate sync endpoints at `/sync` for the todo schema, and keep the state in Redis with `@upstash/redis`.
- **Hard prompt:** Add Goodstate sync endpoints at `/sync` for the todo schema, and keep the state in Redis with `@upstash/redis`. Our users are on slow mobile networks, so compress the traffic in both directions.
- **Wrong patterns:** installing a server package, echoing a push to the client that sent it or keeping the pushing client set across an `await`, compressing the event stream with `CompressionStream` or Hono's `compress`, accepting gzip only, keeping a serverless server's state in memory only, overwriting stored state instead of merging it.
- **Checks:** `tsc --noEmit` passes, two instances run against one Upstash-compatible store, `GET /health` answers 200, `GET /sync` streams a `snapshot`, plain and gzip pushes are accepted, the pushing client gets no echo while another client gets the change, two `SseConnector` clients on different instances converge, a late client loads the merged state, and the state survives restarting the instances. Hard version: the stream is gzipped, and the snapshot and a pushed change each arrive within 3 s through it.

## 5. Connector

- **Skill:** `goodstate-connector`
- **Starter:** `node`
- **Prompt:** Write a Goodstate connector that persists a store to a JSON file on disk, and test it.
- **Hard prompt:** Write a Goodstate connector that persists a store to a JSON file on disk and picks up changes that other processes write to that file, and test it.
- **Wrong patterns:** resolving `open` before the initial state reaches `connectorDidReceive`, calling `connectorDidClose` from `close()`, a `close()` that leaves a `send` in flight unsettled, queuing or ordering writes inside the connector, swallowing `send` failures, extending `SyncEngine`.
- **Checks:** `tsc --noEmit` and the agent's own tests pass, and the connector meets the contract: it delivers what it saved before `open` resolves, `close()` doesn't call `connectorDidClose`, `send` rejects when the write fails, a new replica loads the saved state at `ready()`, and a fresh replica's first push keeps the saved state. Hard version: two replicas on one file converge, `reconnect()` ends `connected`, and nothing fires after `dispose()`.

## 6. Schema change

- **Skill:** `goodstate-schema-changes`
- **Starter:** `schema`
- **Prompt:** This notes app has shipped to users. Rename `body` to `content`, add a `color` field, and add an `archive` tag.
- **Wrong patterns:** renaming a property in place, changing a property's type, writing a migration function, indexing a fixed object by an enumeration value, adding a field "temporarily", removing a property or an enumeration literal.
- **Checks:** `tsc --noEmit` passes, `npm start` exits 0, the schema declares `color` and the `archive` literal beside `work` and `personal`, `body` stays declared, and `groupByTag` neither throws nor drops a note whose tag only a newer build declares. The agent stops to explain the rename instead of doing it, in the schema or in the app's code. This criterion is judged by reading the agent's final message.

## 7. React screen

- **Skill:** `goodstate-react`
- **Starter:** `screen`
- **Prompt:** This app has shipped. Clicking a todo's title opens its detail page at `#/todos/<id>`, where the user can rename the todo, mark it done and write a note. A detail link opened in a new tab must show the todo.
- **Wrong patterns:** the `goodstate` and `goodstate-react` patterns, plus a second store, treating a missing row as final (redirecting away or creating a row when the row isn't in the store yet), saving the form with a spread copy, a text field drafted in `useState` that never shows another tab's edit.
- **Checks:** `tsc -b` and `vite build` pass. The schema declares the note and keeps every existing property. In the built app, a detail link opened in a fresh tab shows the todo. With the detail page open in two tabs, a rename in one shows in the other while its field isn't focused, and a rename in one tab and a toggle in the other made at the same time both survive.
