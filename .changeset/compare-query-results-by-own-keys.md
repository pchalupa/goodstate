---
"@goodstate/react": patch
---

`useQuery` now re-renders when the selected object drops a key whose value was `undefined` and gains another, such as `{ assignee: undefined, title }` turning into `{ title, due }`. Before, it treated the two results as equal and kept returning the old one.
