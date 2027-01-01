---
"@goodstate/guards": minor
---

Adds `isJson` and `assertJson`, which check that a value is JSON data at every level, and the `JSONValue` type they narrow it to.

```ts
import { assertJson } from "@goodstate/guards/assert-json";
import { isJson, type JSONValue } from "@goodstate/guards/is-json";

isJson({ tags: ["urgent", null] }); // true
isJson({ createdAt: new Date() }); // false

assertJson(settings, "Expected settings that JSON can hold.");

const saved: JSONValue = settings;
```
