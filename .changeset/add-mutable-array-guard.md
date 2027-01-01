---
"@goodstate/guards": minor
---

Adds `isMutableArray` and `assertMutableArray`, which narrow a value to an `unknown[]` you can edit in place. `isArray` and `assertArray` narrow it to a `readonly unknown[]`.

```ts
import { assertMutableArray } from "@goodstate/guards/assert-mutable-array";
import { isMutableArray } from "@goodstate/guards/is-mutable-array";

if (isMutableArray(tags)) tags.push("urgent");

assertMutableArray(labels, "Expected a list of labels.");
labels.push("urgent");
```

Frozen arrays pass both guards too, so use them only on an array you may edit.
