---
author: Petr Chalupa
date: 2026-12-06
---

# ADR-28: Name connector packages after connectors

Amends [ADR-27](ADR-27-compose-sync-engines-from-connectors.md).

## Context

[ADR-27](ADR-27-compose-sync-engines-from-connectors.md) made `SyncEngine` one concrete class in `@goodstate/sync-engine` and turned every backend into a `Connector`. It renamed the exported classes, so `LocalStorageSync` became `LocalStorageConnector`, but it kept the package names.

Five packages now export only connectors, and none of them syncs on its own:

| Package                         | Exports                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------- |
| `@goodstate/local-storage-sync` | `LocalStorageConnector`                                                          |
| `@goodstate/indexdb-sync`       | `IndexDbConnector`                                                               |
| `@goodstate/broadcast-sync`     | `BroadcastConnector`                                                             |
| `@goodstate/sse-sync`           | `SseConnector`, and `SseServer` on `/server`                                     |
| `@goodstate/redis-sync`         | `RedisStorageConnector`, `RedisPubSubConnector`, `fromNodeRedis` and the clients |

An app installs one of them next to `@goodstate/sync-engine` and writes `new SyncEngine(store, new LocalStorageConnector("my-app"))`. The `-sync` suffix suggests that the package syncs a store by itself, as it did before ADR-27, and the import `LocalStorageConnector` from `@goodstate/local-storage-sync` names two different things.

As of 2026-12-06, the first four are published on npm at 9.0.0. `@goodstate/redis-sync` hasn't been released. Every `@goodstate/*` package already gets a major version in this release, and Changesets keeps them at one version through the `fixed` group in `.changeset/config.json`.

## Decision

We will rename the five packages so each name ends in `-connector`, and move their directories under `packages/` to match:

| Before                          | After                                |
| ------------------------------- | ------------------------------------ |
| `@goodstate/local-storage-sync` | `@goodstate/local-storage-connector` |
| `@goodstate/indexdb-sync`       | `@goodstate/indexdb-connector`       |
| `@goodstate/broadcast-sync`     | `@goodstate/broadcast-connector`     |
| `@goodstate/sse-sync`           | `@goodstate/sse-connector`           |
| `@goodstate/redis-sync`         | `@goodstate/redis-connector`         |

The renamed packages keep their versions and their place in the `fixed` group, so they first publish as the next major version, not as 1.0.0. Their changelogs move with them. Entry points stay the same, so `SseServer` is imported from `@goodstate/sse-connector/server`.

After the new names are published, we will deprecate the four published `-sync` packages on npm with a message that names the replacement. They get no further releases.

`@goodstate/sync-engine` keeps its name, because it does hold the engine.

## Alternatives considered

**Keep the `-sync` names, as ADR-27 decided.** It needs no npm deprecation and no dependency change for apps. We rejected it because a package name is the first thing an app author reads. It should say what the package gives them, and these packages give them a connector to pass to an engine from another package.

**Rename only `@goodstate/local-storage-sync`.** It's the package where the mismatch was first noticed. We rejected it because the other four have the same mismatch, and two suffixes for the same kind of package would make readers wonder what separates them.

**Ship every connector from one `@goodstate/connectors` package with subpaths.** It would be one dependency and one name to learn. We rejected it because the connectors run in different places and need different things. The browser connectors use web APIs, `@goodstate/sse-connector` needs `EventSource`, and the Redis connectors expect an app's own Redis client. With separate packages, apps install only the connectors they use.

## Consequences

Apps change their dependency and their import specifier when they upgrade, for example from `@goodstate/local-storage-sync` to `@goodstate/local-storage-connector`. They already change their imports in this release because of ADR-27, so the rename adds no extra upgrade. The changesets show the new name in every migration example.

The old packages stay on npm at 9.0.0 with a deprecation notice. npm download counts and search ranking start again from zero under the new names. The `homepage` links in the published 9.0.0 manifests point to `packages/*-sync` directories that no longer exist on `main`.

`@goodstate/sse-connector` also holds `SseServer` on its `/server` entry point, and `SseServer` isn't a connector. We accept that, because [ADR-23](ADR-23-put-a-transport-under-sync-engines.md) has each transport package ship both halves of its wire, and the client and the server share one wire format in `src/wire.ts`.

Deprecating the old packages is follow-on work after the release, run with `npm deprecate` by someone who can publish to the `@goodstate` scope.
