---
"@goodstate/guards": minor
---

Adds `isJSON` and `assertJSON`, which check that a value is JSON data at every level, and the `JSONValue` type they narrow it to.

```ts
import { assertJSON } from "@goodstate/guards/assert-json";
import { isJSON, type JSONValue } from "@goodstate/guards/is-json";

isJSON({ tags: ["urgent", null] }); // true
isJSON({ createdAt: new Date() }); // false

assertJSON(settings, "Expected settings that JSON can hold.");

const saved: JSONValue = settings;
```
