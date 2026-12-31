---
"@goodstate/schema": major
---

Shapes are typed by the value they describe, so `Shape<string>` accepts any shape of a string, and `Infer` accepts only schemas and shapes. Schemas you write out, and types such as `ObjectShape<{ title: StringShape }>`, compile as before.

A generic function that passes its type parameter to `object()`, `array()` or `new Schema()` has to ask for proof of what the shapes describe:

```ts
import { object, type Shape, type Shapes } from "@goodstate/schema";

// Before
function row<Properties extends Record<string, Shape>>(properties: Properties) {
	return object(properties);
}

// After
function row<Properties extends Record<string, Shape>>(properties: Properties & Shapes<Properties>) {
	return object(properties);
}
```

For `array()`, the type is `Item & Shape<Infer<Item>>`. A function that adds properties of its own to a type parameter can't call `object()` on the result anymore. Return the properties and call `object()` where their types are known.

A class that extends `Shape` has to implement `createDefault()` and `read(source, reader)`. The shapes of single values now share a base class, `ScalarShape` from `@goodstate/schema/scalar-shape`, which has `matches(value)` to check a value and `fit(value)` to replace one that doesn't fit with the default.
