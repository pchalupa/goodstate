---
"@goodstate/store": major
---

The state you read and edit always has the type your schema infers. A replica on another schema could break that type before.

A single value of another type reads as the default, so a `number()` that holds `"5"` reads as `0`. The stored value stays and keeps syncing until you write another value. An enumeration literal your schema doesn't declare still reads as it is, and its type is now `UndeclaredLiteral` from `@goodstate/schema`. A field keeps its value when you assign one that doesn't fit the schema, and an array item that doesn't fit becomes the default. Before, `NaN` reached other replicas as `null`, and `undefined` made their `merge` throw.

`console.log(draft)` prints the default of every field the recipe hasn't read yet. Log `JSON.stringify(draft)` to see the values.

A generic function that passes its schema to `new Store()` has to ask for proof of the state type:

```ts
import type { Infer, Readable, Schema } from "@goodstate/schema";

// Before
function openStore<StateSchema extends Schema>(schema: StateSchema) {
	return new Store(schema);
}

// After
function openStore<StateSchema extends Schema>(schema: StateSchema & Readable<Infer<StateSchema>>) {
	return new Store(schema);
}
```
