# @goodstate/store

Schema-typed state container that merges concurrent changes without conflicts.

The package ships the `goodstate` agent skill in `skills/goodstate`, which teaches coding agents the store, its schema and how replicas merge.

## Installation

```sh
npm install @goodstate/store @goodstate/schema
```

## Usage

```ts
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";

const schema = new Schema({ todos: array(object({ id: string(), title: string() })) });

const store = new Store(schema);

store.mutate((draft) => {
	draft.todos.push({ id: "1", title: "Write README" });
});

store.query((state) => state.todos);
```

`query` runs the selector once and returns its result. To read again after a change, call it from an `onChange` listener.

### Listening for changes

`onChange` calls a listener with the names of the top-level properties that changed and returns a function that stops listening. Pass the names to `encode` to get the encoded entries of those properties.

```ts
const unsubscribe = store.onChange((names) => {
	socket.send(JSON.stringify(store.encode(names).data));
});

unsubscribe();
```

### Merging replicas

Each store that uses the same schema is a replica. `encode()` returns the whole state as one entry per top-level property under `data`, or only the properties whose names you pass. `merge(entries)` merges any set of those entries, keyed by property name, into another replica. Entries are plain JSON, so they can be sent over any transport. To bring two replicas up to date with each other, merge each one's entries into the other:

```ts
const fromFirst = first.encode().data;
const fromSecond = second.encode().data;

first.merge(fromSecond);
second.merge(fromFirst);
```

`merge` applies the whole batch as one change, so `onChange` listeners hear about it once. It decodes every entry before it applies any, so an entry that can't be decoded throws and leaves the store unchanged. Names the schema doesn't declare are ignored.

When both replicas write the same value, the later write wins. Arrays merge as a union keyed by item. An item one replica added appears on both, an item one replica removed stays removed, and the order of items converges across replicas. When replicas use different schemas, nested fields the local schema doesn't declare still merge and reach other replicas, but `query` and `mutate` don't see them. Replacing an array item with a spread copy drops them. A value that changed between an object, an array and a single value keeps its local value, and array items that changed the same way are skipped. A single value of another type, such as a string where the schema has a number, reads as the default and stays stored until you write another value. An enumeration literal the schema doesn't declare reads as it is, typed as [`UndeclaredLiteral`](https://github.com/pchalupa/goodstate/tree/main/packages/schema#undeclared-enumeration-literals).

To keep a store in sync continuously, use a sync engine such as [`@goodstate/broadcast-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/broadcast-connector) or [`@goodstate/sse-connector`](https://github.com/pchalupa/goodstate/tree/main/packages/sse-connector), or write a connector for [`@goodstate/sync-engine`](https://github.com/pchalupa/goodstate/tree/main/packages/sync-engine).
