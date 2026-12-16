---
"@goodstate/schema": major
"@goodstate/store": major
"@goodstate/react": major
---

Describe a store's root with `new Schema({...})` instead of `object({...})`. Each property of a `Schema` is a root the store persists and syncs on its own, and the types no longer let you nest a root or give it a title.

`new Store()` and `createStore()` accept only a `Schema` now, and the schema classes are renamed: the base class `Schema` becomes `Shape`, and its subclasses become `StringShape`, `NumberShape`, `BooleanShape`, `EnumerationShape`, `ObjectShape` and `ArrayShape`, imported from `@goodstate/schema/*-shape`. `Shape` no longer takes a type parameter, and `InferStateType` is renamed to `Infer`, which gives the data type a schema or shape describes. To migrate, replace the root `object()` and rename the types you import:

```ts
// Before
import { array, object, type Schema, string } from "@goodstate/schema";

const schema = object({ todos: array(object({ title: string() })) });
const field: Schema = string();

// After
import { array, object, Schema, type Shape, string } from "@goodstate/schema";

const schema = new Schema({ todos: array(object({ title: string() })) });
const field: Shape = string();
```
