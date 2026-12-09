---
author: Petr Chalupa
date: 2026-12-09
---

# ADR-33: Let apps reconnect sync engines

Amends [ADR-17](ADR-17-retry-disconnected-engines-on-wake-signals.md) and [ADR-32](ADR-32-retry-the-example-remote-engine-with-backoff.md).

Amended by [ADR-34](ADR-34-keep-undelivered-roots-pending-in-memory.md): the engine no longer skips a rejected push. Its roots go out with the next change or `flush()`, so `reconnect()` is needed only when no later change comes.

## Context

[ADR-17](ADR-17-retry-disconnected-engines-on-wake-signals.md) leaves recovery to the app, which calls `retry()` on whatever signals it has. `retry()` only leaves `disconnected`, so an app can't act while the engine reports `connected`.

An engine can report `connected` while its connection doesn't work. With Firefox's network throttling set to offline, the open [`EventSource`](https://developer.mozilla.org/en-US/docs/Web/API/EventSource) stream keeps delivering while every new request fails. A real network can do the same: a `POST` times out or a proxy answers 5xx while the stream stays open. After a switch from Wi-Fi to mobile data, the old stream's socket can stall without an error. In each case the stream doesn't reconnect, so `connectorDidReconnect` never pushes the full state. [ADR-16](ADR-16-give-sync-engines-a-connection-lifecycle.md) reports a rejected push and skips it, so an edit made then reached no other client until its root changed again.

The app sees these failures. A rejected push arrives at `onError`, and the browser fires `online` and, in Chromium, a `change` event on [`navigator.connection`](https://developer.mozilla.org/en-US/docs/Web/API/NetworkInformation). [`Session`](../../packages/sync-engine/src/session.ts) already has a `reopen` event that takes a connected engine back to `connecting`, and every new connection pushes the full state.

## Decision

We will add `reconnect()` to [`SyncEngine`](../../packages/sync-engine/src/sync-engine.ts) and keep deciding when to call it in the app.

`reconnect()` sends `reopen` to a connected engine and `retry` otherwise. A connected engine closes its connector, opens it again, merges the initial state and pushes the full state. A disconnected engine connects as with `retry()`. An idle, connecting or disposed engine ignores it, so repeated calls and calls during an attempt do nothing. The engine itself still skips a rejected push and stays connected, as ADR-16 decided. `retry()` stays for apps that only want to leave `disconnected`.

The [example app](../../examples/react/src/store.ts) calls `reconnect()` on `online` and on `navigator.connection` changes where the browser has them. It keeps calling `retry()` when the tab becomes visible, because returning to a tab doesn't mean the connection changed.

[`reconnectWithBackoff`](../../examples/react/src/modules/sync/reconnect-with-backoff.ts) replaces `retryWithBackoff` from [ADR-32](ADR-32-retry-the-example-remote-engine-with-backoff.md). It schedules `reconnect()` when the engine disconnects and when it reports an error while connected, which covers a rejected push. The jittered delay doubles with each failure up to 30 seconds. It starts over only once a connection stays up for 30 seconds without an error, because a connection whose full push is rejected connects first and then fails. A scheduled reconnect is cancelled when another one starts.

## Alternatives considered

**Reopen inside the engine when a push is rejected.** Every app would recover without wiring anything. It lost because it builds a recovery policy into the engine, which ADR-17 keeps in the app. To avoid reconnecting in a loop against a peer that rejects every push, the engine would need its own rule for the full push, such as disconnecting, and still couldn't wait between attempts without a timer.

**Make `retry()` reopen a connected engine.** Apps would get the new behavior without a new method. It lost because it changes what existing calls do: the example's visibility handler and the Redis connector's per-request `retry()` would replace a working connection every time.

**Expose `Session`.** Apps could send any event. It lost for the reason [ADR-18](ADR-18-expose-store-and-sync-engines-through-listener-methods.md) moved the lifecycle onto the engine: one method covers what apps need without exposing every transition.

## Consequences

An app can now recover a connection the engine still reports as `connected`. The example pushes an edit that failed during throttling a second or so after the next attempt goes through, and the [devices end-to-end test](../../examples/react/e2e/devices.spec.ts) covers it.

Each `reconnect()` of a connected engine costs a new stream and a full push, even when the old stream worked. In the example that happens on every `online` and network change, and after every reported error while connected. Errors while connected include received batches that can't be decoded, so a peer that keeps sending them makes the example reconnect on its backoff schedule.

An app that calls `reconnect()` straight from `onError` reconnects in a loop against a peer that rejects every push, because each new connection's full push fails again. Apps should schedule it with a delay, as `reconnectWithBackoff` does.

Apps without a policy keep the behavior from ADR-16. A rejected push is reported and skipped, and the change reaches the peer when its root changes again or the engine reconnects.

Adding `reconnect()` is a minor release for `@goodstate/sync-engine`.
