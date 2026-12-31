# Repository Guide

- `packages/*` are public `@goodstate/*` libraries, except the private `@goodstate/build-config`, `@goodstate/oxlint-config`, `@goodstate/test-config` and `@goodstate/typescript-config`; `examples/*` are private examples.
- Library `exports` are generated: edit the entries in a package's `tsdown.config.ts`, then run `pnpm build` to rewrite `exports` and `publishConfig.exports`.
- In the workspace, library `exports` resolve to `src/*.ts`, so everything runs on source without a build. Only `pnpm pack` and `pnpm publish` swap in `publishConfig.exports` from `dist`, so publish through pnpm (`changeset publish` uses it) and never `npm publish`.
- Do not use TypeScript type casts (`as Type` or `<Type>value`); narrow or model the type correctly instead.
- `any` is prohibited. Type values of unknown shape as `unknown` and narrow them before use.
- Prefer `if` statements over ternary operators.
- Write `if` conditions in positive form (`if (isReady)` with an `else`, over `if (!isReady)`), and put the main path inside the condition instead of returning early.
- Name delegate methods after the sender's event with `Will`, `Did` or `Should`, such as `sessionDidConnect`. When the sender asks its delegate to do work and waits for it, use `Will` and return a promise as the completion, such as `outboxWillSend`.
- Name a class whose job is to be a delegate after what it is the delegate of, ending in `Delegate`, such as the store's `EntityDelegate` class, which implements the `EntityDelegate` interface of `@goodstate/entities`.
- Name `Observable` instances `<event>Observable` with the singular event noun (matching any `on<Event>` method, such as `#changeObservable` for `onChange` and `#errorObservable` for `onError`), or `observable` when there is no domain event.
- Name files and directories in kebab-case. TanStack route files under `examples/react/src/routes` are exempt because their names define the routes.
- Document public API (what a public package's `exports` reach) with JSDoc: a one-line summary, then what the signature can't carry, such as a constraint the caller must respect, `@throws` or a default, and an `@example`. An exported symbol's example starts with its import, and each member of a public interface gets its own summary.
- Give internal code at most a one-line JSDoc summary for navigation.
- Express intent through names and structure; reserve comments for JSDoc.
- Add a Changeset for consumer-visible changes to public `@goodstate/*` packages. `example-react` is ignored by Changesets.
- Skills in `packages/*/skills` ship with their package: change a skill in the same PR as the API it describes.
- Never run `git commit` or post replies to PR comments unless the user explicitly asks for it.
- `evaluation/` is the private `evaluation` workspace package: the harness that collects the thesis evaluation data (Playwright scenarios against production builds of `examples/react`, and convergence property tests); run its commands from that folder. Start with [`evaluation/README.md`](evaluation/README.md).
