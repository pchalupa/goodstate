# example-astro

An Astro page that lists boards and ticket counts once the first sync completes.

## Run locally

Start Astro and the [sync server](../server) from the repository root with Node.js 24+ and pnpm 12.31.0.

```sh
pnpm install
pnpm --filter example-astro --filter example-server --parallel run dev
```

Open [localhost:3002](http://localhost:3002). **Synced** with an empty list means there are no boards yet.

To add a board, start [React](../react) in a second terminal.

```sh
pnpm --filter example-react dev
```

Create a board at [localhost:3000](http://localhost:3000), then reload Astro. [The page](src/main.ts) waits up to five seconds for `ready()` and renders once.

If Astro stays running after Ctrl+C, stop it with `pnpm --filter example-astro exec astro dev stop`.

## Change servers

`PUBLIC_REMOTE_URL` defaults to `http://localhost:3001/sync`. Set it to `https://example-server.goodstate.dev/sync` to list boards from the deployed server.
