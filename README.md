<img alt="Goodstate. State that survives the dark side. Local-first state for TypeScript." src="https://raw.githubusercontent.com/pchalupa/goodstate/main/docs/design/assets/readme-banner.jpg" width="836" />

# Goodstate

Local-first state management for TypeScript. You describe your state with a schema, and a store keeps it in [conflict-free replicated data types](https://crdt.tech/) (CRDTs), so changes made offline, in other tabs, or on other devices merge into the same result. Sync engines connect the store to IndexedDB, other tabs, or a server.

## Quick start

Start with a schema and a store.

```sh
npm install @goodstate/store @goodstate/schema
```

```ts
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

const store = new Store(schema);

store.onChange(() => console.log(store.query((state) => state.todos)));

store.mutate((draft) => {
	draft.todos.push({ id: "1", title: "Write README" });
});
```

Adopt the rest one package at a time. Add React hooks, persistence on the device, and sync with a server when you need them. `createStore` creates the same store and returns hooks bound to it.

```sh
npm install @goodstate/react @goodstate/sync-engine @goodstate/indexdb-connector @goodstate/sse-connector
```

```ts
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { createStore } from "@goodstate/react";
import { array, object, Schema, string } from "@goodstate/schema";
import { SseConnector } from "@goodstate/sse-connector";
import { SyncEngine } from "@goodstate/sync-engine";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

export const { store, useQuery, useMutation } = createStore(schema);

const persistence = new SyncEngine(store, new IndexDbConnector("my-app"));
const remote = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));

remote.onError((error) => console.error(error));

persistence.connect();
remote.connect();
```

Each `SyncEngine` links the store to one connector. `IndexDbConnector` saves the state on the device and `SseConnector` syncs it with a server. Use either one or both. For small state, [`@goodstate/local-storage-connector`](packages/local-storage-connector) saves it to `localStorage` and shares it between tabs. To write your own connector, see [`@goodstate/sync-engine`](packages/sync-engine#writing-a-connector).

> [!NOTE]
> Engines start idle, so you can add listeners before calling `connect()`.

## Run a server

A server is another replica with its own store. There is no server package. Add two routes to the backend you already have:

- `GET` streams `store.encode().data` as the first server-sent event, then every change from `store.onChange`.
- `POST` merges the pushed batch with `store.merge`.

[`@goodstate/sse-connector`](packages/sse-connector#server-endpoints) describes these endpoints, and [`examples/server`](examples/server) serves them on [Hono](https://hono.dev). Changes the backend makes with `store.mutate` reach the clients too.

To keep the state across restarts or share it between serverless instances, add [`@goodstate/redis-connector`](packages/redis-connector). On Cloudflare Workers, keep the store in a Durable Object and persist it with [`@goodstate/durable-object-connector`](packages/durable-object-connector). A Node server with a disk can keep it in a file with [`@goodstate/file-system-connector`](packages/file-system-connector). For other storage, merge the stored state with `store.merge` before serving requests and write back every change from `store.onChange`.

## Agent skills

Each package ships [agent skills](https://agentskills.io) for its API. Install them with the skills CLI, which adds them from `main`:

```sh
npx skills add pchalupa/goodstate
```

To get the skills that match your installed version, link them from the packages instead. Install `@goodstate/store` directly, because the other skills build on its skill.

With pnpm 12.18 or later, allow skills for each Goodstate package you install and list your agents' skill folders in `pnpm-workspace.yaml`:

```yaml
permissions:
  "@goodstate/store":
    skills: true
  "@goodstate/react":
    skills: true

skills:
  dirs:
    - .claude/skills
    - .agents/skills
```

With npm, or yarn with `nodeLinker: node-modules`, link the skills after each install or upgrade:

```sh
npx skills sync -y -a claude-code
```

## How it works

The store carries all state on board, like a spacecraft that keeps flying without the ground. Sync engines open links to the outside and merge whatever comes back.

## Examples

- [`examples/react`](examples/react) is a kanban board that works offline, syncs between tabs, and merges edits from other devices through a server.
- [`examples/server`](examples/server) is the sync server the other examples connect to. It runs in memory locally and in a Durable Object on Cloudflare Workers.
- [`examples/astro`](examples/astro) lists the boards on an Astro page without a UI framework.
- [`examples/node`](examples/node) watches this repository for `TODO` comments and adds them to the board as tickets over server-sent events.
- [`examples/agent`](examples/agent) is an AI agent that reviews the descriptions of tickets assigned to it.
- [`examples/schema`](examples/schema) holds the schema all the examples share.
