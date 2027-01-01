<img alt="Goodstate. State that survives the dark side. Local-first state for TypeScript." src="https://raw.githubusercontent.com/pchalupa/goodstate/main/docs/design/assets/readme-banner.jpg" width="836" />

# Goodstate

Local-first state for TypeScript. Your app reads and writes data offline. When devices reconnect, Goodstate merges their edits.

[Try the playground](https://goodstate.dev/#playground) · [Build a synced todo list](https://goodstate.dev/start/quick-start/) · [Open the kanban demo](https://example-react.goodstate.dev)

## Quick start

Simulate two devices editing the same todo offline. The phone sets the title. The laptop marks it done.

```sh
npm install @goodstate/store @goodstate/schema
```

Save this as `demo.ts`.

```ts
import { boolean, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todo: object({ title: string(), done: boolean() }) });
const phone = new Store(schema);
const laptop = new Store(schema);

phone.mutate((draft) => {
	draft.todo.title = "Buy milk";
});

laptop.mutate((draft) => {
	draft.todo.done = true;
});

phone.merge(laptop.encode().data);
laptop.merge(phone.encode().data);

console.log(phone.query((state) => state.todo));
console.log(laptop.query((state) => state.todo));
```

Run `npx tsx demo.ts`. Both stores print `{ title: 'Buy milk', done: true }`.

The two `merge` calls simulate the devices reconnecting. In an app, a [sync engine](packages/sync-engine) handles the exchange.

## Add to your app

Start with a [schema](packages/schema) and an in-memory [store](packages/store). Attach one sync engine per connector.

| Task                                      | Use                                                                           |
| ----------------------------------------- | ----------------------------------------------------------------------------- |
| Read state in React                       | [`useQuery`](packages/react)                                                  |
| Keep data across reloads                  | [IndexedDB](packages/indexdb-connector)                                       |
| Share edits across tabs                   | [BroadcastChannel](packages/broadcast-connector)                              |
| Save small settings and share across tabs | [localStorage](packages/local-storage-connector)                              |
| Sync across devices                       | [Server-sent events](packages/sse-connector) and [your server](#run-a-server) |
| Export or import JSON                     | [Backup](packages/backup)                                                     |
| Let AI agents read and edit the state     | [MCP server](packages/mcp-server)                                             |
| Connect your own storage                  | [Write a connector](packages/sync-engine#writing-a-connector)                 |

[How edits merge](https://goodstate.dev/start/how-it-works/)

## Run a server

Give your backend a store with the same schema as your clients. [Two routes](packages/sse-connector#server-endpoints) handle sync. `GET /sync` streams a snapshot and changes. `POST /sync` merges incoming edits.

For persistence, use a [file on a Node.js server](packages/file-system-connector), [Redis](packages/redis-connector) or a [Cloudflare Durable Object](packages/durable-object-connector).

## Examples

Run the [React board](examples/react) and [sync server](examples/server) from the repository root with Node.js 24+ and pnpm 12.31.0.

```sh
pnpm install
pnpm --filter example-react --filter example-server --parallel run dev
```

Open [the app](http://localhost:3000), sign up with a passkey and create a board. Open the board in two tabs. Add a ticket in one and watch it appear in the other.

[Expo for iOS](examples/expo) · [Astro board list](examples/astro) · [Node TODO watcher](examples/node) · [Ticket review agent](examples/agent) · [MCP server for the board](examples/mcp-server) · [Shared schema](examples/schema)

## Agent skills

The store, schema, React, sync engine and SSE connector packages ship [agent skills](https://agentskills.io). Install them from `main`.

```sh
npx skills add pchalupa/goodstate
```

<details>
<summary>Match skills to your installed packages</summary>

Install `@goodstate/store` directly. The other skills build on its `goodstate` skill.

With pnpm 12.18+, set your agent directories and enable skills for each package in `pnpm-workspace.yaml`.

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

With npm or Yarn using `nodeLinker: node-modules`, run this after each install or upgrade.

```sh
npx skills sync -y -a claude-code
```

</details>
