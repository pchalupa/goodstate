---
author: Petr Chalupa
date: 2026-12-07
---

# ADR-29: Create sync engines through connector factories

Superseded by [ADR-30](ADR-30-construct-sync-engines-with-new.md): the factories are removed, and every engine is built with `new SyncEngine(store, connector)`.

Amends [ADR-27](ADR-27-compose-sync-engines-from-connectors.md) and builds on [ADR-28](ADR-28-name-connector-packages-after-connectors.md).

## Context

[ADR-27](ADR-27-compose-sync-engines-from-connectors.md) made `SyncEngine` one concrete class that takes a `Connector`. Every backend ships as a connector package: `@goodstate/indexdb-connector`, `@goodstate/local-storage-connector`, `@goodstate/broadcast-connector`, `@goodstate/sse-connector` and `@goodstate/redis-connector`.

To persist a store in IndexedDB, an app installed three packages: `@goodstate/store`, `@goodstate/sync-engine` and `@goodstate/indexdb-connector`. Every connector package already depends on `@goodstate/sync-engine`, so the engine is installed anyway. But strict package managers such as pnpm refuse to import a package the app doesn't list itself, so the app had to add it.

## Decision

Each connector package will export a factory next to its connector class. The factory builds the engine and returns it idle, typed with its connector:

```ts
const persistence = createIndexDbSync(store, "my-app"); // SyncEngine<IndexDbConnector>
const remote = createSseSync(store, new URL("/sync", location.origin));

remote.onError((error) => console.error(error));
persistence.connect();
remote.connect();
```

| Package                              | Factory                                                                                              |
| ------------------------------------ | ---------------------------------------------------------------------------------------------------- |
| `@goodstate/indexdb-connector`       | `createIndexDbSync(replica, name?)`                                                                  |
| `@goodstate/local-storage-connector` | `createLocalStorageSync(replica, name?)`                                                             |
| `@goodstate/broadcast-connector`     | `createBroadcastSync(replica, name?)`                                                                |
| `@goodstate/sse-connector`           | `createSseSync(replica, url, options?)`                                                              |
| `@goodstate/redis-connector`         | `createRedisStorageSync(replica, client, key)` and `createRedisPubSubSync(replica, client, channel)` |

An app then installs `@goodstate/store` and the connector packages it uses, and never imports `@goodstate/sync-engine`. The connector classes stay exported for tests, for composing engines by hand with `new SyncEngine(store, connector)`, and for anyone writing their own connector against `@goodstate/sync-engine`.

The names follow `createStore` in `@goodstate/react`. The factories don't connect, because engines start idle so listeners can be added before `connect()`.

## Alternatives considered

**Re-export `SyncEngine` from every connector package.** It costs one line per package. We rejected it because the same class would be importable from six packages, and an app using two connectors would have to pick one to import it from for no reason it can see.

**One umbrella `goodstate` package with entry points per connector.** One install would cover the whole library. We rejected it for now because it needs a new publishing setup, optional peer dependencies for React and Node types, and it installs every connector's dependencies even for apps that use one. The Changesets `fixed` group keeps versions aligned, so it stays cheap to add later.

**Move `SyncEngine` into `@goodstate/store`.** The common case would be two installs as well. We rejected it because [ADR-13](ADR-13-attach-persistence-and-sync-from-outside-the-store.md) keeps sync outside the store, and connector packages would then depend on the whole store.

## Consequences

The documented path is one factory call per backend, and an app's `package.json` lists only the packages it imports from.

There are two ways to build an engine: the factory and the class. The READMEs lead with the factory and mention the class only for custom setups.

Each new connector package adds a factory. Its return type names the connector, so `engine.connector` is typed without casts.
