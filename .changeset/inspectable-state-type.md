---
"@goodstate/react-devtools": minor
---

`Inspectable` accepts a type argument for its state, so on an `Inspectable<State>` the selector you pass to `query` receives a `State` instead of `unknown`. Without the argument the state stays `unknown`, so existing code works as before.
