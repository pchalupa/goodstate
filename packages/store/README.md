# @goodstate/store

Read and edit typed state in memory. Merge offline edits from other replicas when they reconnect.

## Installation

```sh
npm install @goodstate/store @goodstate/schema
```

## Usage

Create one store for your app in `store.ts`. Arrays start empty.

```ts
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });
export const store = new Store(schema);
```

Add a todo and read the count in another module.

```ts
import { store } from "./store";

store.mutate((draft) => {
	draft.todos.push({ id: crypto.randomUUID(), title: "Write README" });
});

console.log(store.query((state) => state.todos.length));
```

This prints `1`. Each `mutate` applies the draft as one change. If the callback throws, the store discards the edits. `query` reads a frozen snapshot once. Unchanged parts keep their references.

## Listening for changes

`onChange` reports the names of changed top-level properties (roots). Pass them to `encode` to get just those entries.

```ts
const unsubscribe = store.onChange((roots) => {
	console.log(store.encode(roots).data);
});
```

Call `unsubscribe()` to stop listening.

## Merging replicas

Copy the todo you just added to a second replica.

```ts
import { Store } from "@goodstate/store";

const other = new Store(store.schema);
other.merge(store.encode().data);

console.log(other.query((state) => state.todos[0]?.title));
```

This prints `Write README`. To sync both ways, call `store.merge(other.encode().data)` after editing the other replica.

`encode().data` contains one JSON entry per root. `merge` skips unknown roots and reports at most one change per batch. A decoding error cancels the entire batch.

| Concurrent edits        | Result                                                           |
| ----------------------- | ---------------------------------------------------------------- |
| Same scalar field       | The later timestamp wins.                                        |
| Different object fields | Both edits survive.                                              |
| Array items             | Additions combine, removals persist and replicas agree on order. |

**Edit rows in place.** A spread copy replaces the row, even with the same `id`. This drops nested fields unknown to the local schema.

Nested fields from newer schemas otherwise survive merges and sync, hidden from `query` and `mutate`. If a value changes between object, array and scalar, the local value stays. Incompatible array items are skipped.

For continuous sync, pair a [sync engine](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine) with a [tab](https://github.com/pchalupa/goodstate/tree/main/packages/broadcast-connector) or [server](https://github.com/pchalupa/goodstate/tree/main/packages/sse-connector) connector.

[Agent skill](https://github.com/pchalupa/goodstate#agent-skills) · `goodstate`
