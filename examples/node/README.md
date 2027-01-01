# example-node

Turn new `// TODO: …` comments in `packages/` into tickets on the **TODO** board.

## Run locally

Start the [React board and sync server](../react#run-locally). In a second terminal at the repository root, run the watcher.

```sh
pnpm --filter example-node dev
```

Wait for the “Watching” log. Save a file under `packages/` with the line `// TODO: Update docs`. Open the **TODO** board at [localhost:3000](http://localhost:3000). The **Update docs** ticket shows the file and line number.

[The watcher](src/index.ts) scans files when they change. It skips hidden paths, `node_modules` and `dist`. A repeated title in the same file creates only one ticket.

## Configuration

| Variable     | Default                      | Purpose                                                                             |
| ------------ | ---------------------------- | ----------------------------------------------------------------------------------- |
| `REMOTE_URL` | `http://localhost:3001/sync` | Use `https://example-server.goodstate.dev/sync` to send tickets to the shared board |
| `LOG_LEVEL`  | `info`                       | Log verbosity                                                                       |

The watcher exits if the initial sync fails. If the engine disconnects later, it retries after five seconds.
