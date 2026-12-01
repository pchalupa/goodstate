---
"@goodstate/sync-engine": minor
---

Adds `ready()` to wait until a sync engine has connected and merged its initial state, for code without a reactive UI such as scripts, server rendering or a plain page script.

```ts
sync.connect();
await sync.ready();
```

`ready()` rejects when the connection attempt fails, and the error still goes to `onError`. It rejects with an `AbortError` once the engine is disposed. Pass a `signal` to stop waiting:

```ts
await sync.ready({ signal: AbortSignal.timeout(5_000) });
```
