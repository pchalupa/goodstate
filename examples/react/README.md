# example-react

A kanban board that works offline and merges edits across tabs and devices.

[Try the live board](https://example-react.goodstate.dev) · [See the store setup](src/store.ts)

## Run locally

From the repository root with Node.js 24+ and pnpm 12.31.0, start the board and [sync server](../server) together.

```sh
pnpm install
pnpm --filter example-react --filter example-server --parallel run dev
```

Open [localhost:3000](http://localhost:3000), sign up with a passkey and create a board. Open the board in two tabs. Add a ticket in one and watch it appear in the other. Reload to check that the ticket persists.

## Where edits go

[IndexedDB](../../packages/indexdb-connector) saves edits on the device. [BroadcastChannel](../../packages/broadcast-connector) shares them across tabs. [Server-sent events](../../packages/sse-connector) sync devices.

**Board previews use the production sync server.** Edits in a preview reach the live board.

| Build      | Sync endpoint                                                            |
| ---------- | ------------------------------------------------------------------------ |
| Local      | `VITE_REMOTE_URL` defaults to `http://localhost:3001/sync`               |
| Preview    | `<preview-name>.example-react.goodstate.dev/sync` forwards to production |
| Production | `example-react.goodstate.dev/sync` forwards to production                |

## Design

The [specification](docs/specification.md) says what the example apps do. Follow the [design system](docs/design-system.md) when you change the UI.

## Deployment

Workers Builds runs `pnpm build` in `examples/react`. [Wrangler](wrangler.jsonc) serves `dist` with a single-page app fallback. [Production builds](.env.production) use `/sync` on their own origin. [The Worker](worker.ts) forwards those requests to `goodstate-example-server` through a service binding.
