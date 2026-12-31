---
"@goodstate/schema": major
---

The inferred type of an enumeration now includes `UndeclaredLiteral`, a string your schema doesn't declare but a replica on a newer schema can send. A store already returned such strings, and now TypeScript tells you about them. Only a store returns one, so assigning a misspelled literal is still an error.

Give a `switch` over an enumeration a default branch, because an exhaustive `never` check no longer compiles. Where you need only the declared literals, such as the keys of a lookup object, read them from the shape:

```ts
const status = enumeration("todo", "done");

// Before
type Status = Infer<typeof status>; // "todo" | "done"

// After
type Status = (typeof status.literals)[number]; // "todo" | "done"
```
