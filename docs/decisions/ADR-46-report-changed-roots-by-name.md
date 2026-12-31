---
author: Petr Chalupa
date: 2026-12-30
---

# ADR-46: Report changed roots by name

Amends [ADR-18](ADR-18-expose-store-and-sync-engines-through-listener-methods.md).

## Context

ADR-18 gave [`Store`](../../packages/store/src/store.ts) one listener method, `onChange`. It passed the changed top-level fields, which we now call roots, already encoded. Two rules came with that payload: several engines share one encoding of a change, and a store that nobody syncs encodes nothing.

To keep both rules, the store built a record of getters for every change. Each getter encoded its root on the first read and kept the result. The type, `Readonly<Record<string, Encoded>>`, didn't show that reading an entry costs time, or that an entry read later can hold a newer state. `@goodstate/sync-engine` had a test of its own to make sure the engine read the getters right away.

Three places in the repository read the payload: the sync engine, the [example server](../../examples/server/src/server.ts) and the playground on our website. Each of them reads every entry. React, the devtools and the example agent ignore it.

The sync engine has changed since ADR-18. Its [`Outbox`](../../packages/sync-engine/src/outbox.ts) sends one batch at a time and holds back what changes in the meantime. It still took the encoded entries on every change, so ten edits made during a slow request encoded their root ten times, and only the last result was sent.

Encoding a root is cheap next to sending it, but not next to an edit. On 2026-12-30 we measured a root of 1,000 tickets in Node, on one machine. An edit and the query after it took 0.05 ms, and encoding the root took 0.7 ms. Copying the entry with [`structuredClone`](https://developer.mozilla.org/en-US/docs/Web/API/Window/structuredClone), as IndexedDB does when it stores a value, took 3.4 ms. Serializing and compressing it for a server stream took 6 ms.

## Decision

We will pass `Store.onChange` listeners the names of the changed roots, and let each reader encode what it needs, when it needs it.

`Store.encode(roots)` takes the names of the roots to encode and ignores names the schema doesn't declare. Without an argument it returns every root, as before.

[`Replica`](../../packages/sync-engine/src/replica.ts), the interface the sync engine depends on, changes the same way. The outbox keeps only the names of the roots it still has to send, and the engine calls `replica.encode(roots)` when it sends a batch. After it connects, it queues every root.

A batch therefore carries each root as it is when it's sent, not as it was at the time of the edit. That's safe because an entry is a root's full state ([ADR-36](ADR-36-replicate-by-exchanging-state.md)), so a newer entry holds everything an older one did.

ADR-18 considered this design and rejected it for two reasons: every engine would encode the same fields separately, and `encode` would gain an overload. We accept the first, because we now know what it costs. The second came down to one optional parameter.

## Alternatives considered

**Keep the record of getters.** The code that builds it would move to a general helper in `@goodstate/cache`, and nothing would change for listeners. We tried it. We rejected it because the loop and the getters only move to another package, for a single caller.

**Pass a function that encodes the changed roots once.** A listener would call it to get the entries, and all listeners would share the result. It keeps both rules of ADR-18 and shows that reading costs something. We rejected it because it breaks `onChange` just as much, and the engine would still encode on every edit made during a slow request.

**Pass an array of encoded entries.** A TODO in the store proposed it, and it needs no getters. We rejected it because the store would have to encode on every change, even in an app that syncs nothing. The sync engine and the server also need the entries by root name, so each would have to build the record again.

## Consequences

The store encodes nothing when it reports a change. The names go from the queue of [ADR-43](ADR-43-make-the-store-the-delegate-of-every-entity.md) straight to the listeners. The outbox queues names and no entries, so after a failed batch it has no older and newer entry to choose between. It's built on [`BatchQueue`](../../packages/queue/src/batch-queue.ts), which keeps a value for every key. A name has no value of its own, so the outbox stores `true`.

Edits made during a slow request got cheaper. Ten of them now encode their root once per engine, when its next batch goes out.

A change with several readers got more expensive, because they no longer share one encoding. With three engines, an edit encodes its root three times instead of once. A server encodes it once per open stream. For 1,000 tickets that's 0.7 ms each, next to the 6 ms the server already spends on every stream. A server with many streams can encode and serialize a change once, in a single listener, and write the same message to all of them.

This is a breaking change for `@goodstate/store` and `@goodstate/sync-engine`. A listener that sends or saves its argument now calls `store.encode(roots).data`. A custom `Replica` reports names and takes them in `encode`. The type checker finds most of these places, but not all of them, because an array of names can be spread or passed to `JSON.stringify` just like the record before it. Our playground had such a spread. It passed the type checker and stopped the playground from syncing, and only a browser test noticed.

Messages and stored data keep their format, so a client and a server don't have to upgrade together.
