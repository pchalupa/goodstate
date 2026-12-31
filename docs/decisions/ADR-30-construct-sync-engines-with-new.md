---
author: Petr Chalupa
date: 2026-12-07
---

# ADR-30: Construct sync engines with `new`

Supersedes ADR-29.

Amended by [ADR-45](ADR-45-pass-the-store-to-the-react-hook.md): `createStore` is removed, and the `useQuery` hook in `@goodstate/react` takes a store created with `new Store(schema)`.

## Context

ADR-29 added a `createXSync` factory to each connector package, so an app could build an engine without installing `@goodstate/sync-engine`. The rest of the public API is built with `new`: `new Store(schema)` and `new SseServer(store, options)`. An app then mixed two styles in a few lines:

```ts
const store = new Store(schema);
const persistence = createIndexDbSync(store, "my-app");
const sse = new SseServer(store);
```

The factories also hid the composition that [ADR-27](ADR-27-compose-sync-engines-from-connectors.md) introduced: one `SyncEngine` with its backend plugged in as a `Connector`.

## Decision

We will build every engine with `new SyncEngine(store, new XConnector(...))` and remove the `createXSync` factories:

```ts
import { IndexDbConnector } from "@goodstate/indexdb-connector";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";

const store = new Store(schema);
const persistence = new SyncEngine(store, new IndexDbConnector("my-app"));
```

`SyncEngine` is imported from `@goodstate/sync-engine` and nowhere else. An app installs `@goodstate/store`, `@goodstate/sync-engine` and the connector packages it uses. We accept that third install for now.

`createStore` in `@goodstate/react` stays a factory, because it returns hooks rather than an object to call methods on.

## Alternatives considered

**Keep the factories and add `createStore` and `createSseServer`.** The API would be all factories, with the shortest call sites. We rejected it because it hides the engine and connector composition, it would make the class-based core the exception, and `createStore` would clash by name with the React package's factory.

**Subclass `SyncEngine` per connector**, such as `new IndexDbSync(store, "my-app")`. It would keep `new` and spare the install. We rejected it because it brings back inheritance that [ADR-27](ADR-27-compose-sync-engines-from-connectors.md) removed, and it gives two ways to build an engine.

**Export `SyncEngine` from `@goodstate/store`.** Every app installs the store anyway, so the third install would go away. We rejected it because the store package should not carry sync, which [ADR-13](ADR-13-attach-persistence-and-sync-from-outside-the-store.md) keeps outside it.

**Re-export `SyncEngine` from every connector package.** We rejected it because one class would be importable from six packages, which is confusing when an app uses two connectors.

## Consequences

The whole API uses one style, and the code shows the architecture: a store, an engine and a connector.

An app lists one more package in `package.json` than with the factories. If that becomes a real problem, an umbrella package with entry points per connector is the next option to weigh. The Changesets `fixed` group keeps every package on one version, which keeps that option cheap.
