# Answers, failures and the stream's lifetime

Detail for Step 1 of the `goodstate-server` skill.

## Answering a push

- Answer `2xx` once the push merged and, with a persisted store, `flush()` resolved.
- Answer an error status with the `data` of a `failure` message as the body: `{ "code": string, "message": string, "fatal": boolean }`. The client raises `SsePushError` with the `status` and your `code` and passes it to its engine's `onError`. The engine stays connected, and the roots of the failed push go out again with its next change, `flush()` or a new connection.
- `fatal: true` on a push answer means that sending the same push again won't help, such as for a malformed or oversized push. `fatal: false` means a retry can succeed, such as when storage failed. `SseConnector` reads only `code` from a push answer and ignores `fatal`, and the engine sends those roots again either way, so `fatal` there matters only to other client implementations and your logs.
- A body that isn't a `failure` message, such as a proxy's HTML error page, still reaches the client as `SsePushError` with the status and no `code`.

## `failure` events on the stream

- A `failure` event carries the same `{ code, message, fatal }` data. A non-fatal one reaches the client's `onError`, and the stream stays open.
- A fatal one ends this connection. The client closes its `EventSource`, reports `SseStreamError` and its engine becomes `disconnected`. The app may call `retry()`, which the `goodstate-sync` skill recommends, so the client connects again.
- A fatal `failure` before the first `snapshot` fails the connection attempt, and the engine becomes `disconnected` too.

## Revoking access

Revoking a client takes two things:

- Reject its next `GET` and `POST` with an error status from the backend's authentication. An error status on the `GET` makes `EventSource` give up, and the engine becomes `disconnected`.
- End the streams it already has open. Until then, an open stream keeps receiving every `entries` event, and the heartbeat keeps it alive. Close the stream, or send a fatal `failure` on it: either way the client reconnects or `retry()`s into the rejected `GET`.

The Step 1 sample has no handle for the second part: `stop` and the stream's `controller` stay inside `start`, and `createSyncRoutes` returns only `{ stream, push }`. Revocation needs that extension, for example keeping each open stream's `controller` and `stop` per authenticated user so the backend can close them. Nothing in Goodstate ships or tests such a registry.

## Tokens in the URL

- `SseConnector` builds its URL once, in its constructor, and every connection reuses it, including after `retry()` and `reconnect()`. When a token in the URL expires, every reconnect fails until the app builds a new `SseConnector` and `SyncEngine` with a fresh token.
- A token in the query string ends up in access and proxy logs. Prefer a same-origin cookie where you can.

## Closing the stream

- The server may end a stream at any time, such as at a platform's request time limit. `EventSource` reconnects by itself, and the new stream starts with a fresh `snapshot`, which the client merges, so nothing is lost.
- The Step 1 sample writes a `: ping` comment every 5 s instead, so idle timeouts in proxies and runtimes don't close a quiet stream. Drop the heartbeat if you'd rather let streams close and reconnect.
