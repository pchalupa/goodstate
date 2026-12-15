---
author: Petr Chalupa
date: 2026-12-15
---

# ADR-41: Give each package its own error classes

## Context

goodstate is split into small packages that an app combines, and errors cross those boundaries. `store.merge` can reject with an error from `@goodstate/time` when a peer sends a malformed timestamp, or with one from `@goodstate/entities` when an encoded entity has the wrong shape. A sync engine reports connector failures to its listeners, and those come from whichever connector the app chose.

Our packages first threw `TypeError` or `Error` with a descriptive message. A caller could only tell two failures apart by matching the message text, which isn't part of the public API and changes whenever we reword it. Some failures also carry data the caller needs to react: [`SsePushError`](../../packages/sse-connector/src/errors/sse-push-error.ts) has the HTTP `status` of the rejected push, and [`JSONSchemaUnsupportedError`](../../packages/schema/src/errors/json-schema-unsupported-error.ts) has the JSON Pointer of the part it couldn't read.

Every public module of a package is its own subpath export, generated from the package's `tsdown.config.ts` as [AGENTS.md](../../AGENTS.md) describes. Most apps use only the main entry and never catch a specific error. Logs and stack traces print [`error.name`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Error/name), which a subclass inherits as `"Error"` unless it sets its own. [ADR-40](ADR-40-name-base-classes-after-their-family-noun.md) already decided how error classes are named. This record decides where they live, how they're built and how apps import them.

## Decision

We will give each package its own error classes by these rules:

1. A package throws its own error class for every failure a caller could handle or report. It doesn't throw `Error`, `TypeError` or another built-in.
2. Errors live in the package's `src/errors/` directory, one class per file. The file is named after the class in kebab-case, as ADR-40 rule 6 says. A package creates the directory with its first error, so packages that throw nothing have none.
3. Each package with errors has one base class that extends `Error`, named as ADR-40 rule 3 says, such as `StoreError` or `RedisConnectorError`. It declares `public override readonly name: string = "StoreError"`. The `string` annotation lets subclasses narrow `name` to their own literal. Its JSDoc reads "Base class of `@goodstate/store` errors".
4. Every other error extends that base and sets `public override readonly name` to its class name. Its constructor builds the message from its arguments, so callers pass data, not text. Data a caller needs to react is a typed `readonly` field, such as `status` or `pointer`. Its JSDoc is one line that starts with "Raised when".
5. Each error file is its own entry in `tsdown.config.ts` under `errors/<file>`, so apps import it from `@goodstate/<package>/errors/<file>`. The main entry doesn't re-export errors.
6. The changeset that adds or changes an error says where to import it from. When it replaces a built-in, it tells callers what to check instead of `instanceof TypeError`.

An app catches one failure by its class, or anything from a package by the base:

```ts
import { SsePushError } from "@goodstate/sse-connector/errors/sse-push-error";
import { SyncEngineError } from "@goodstate/sync-engine/errors/sync-engine-error";

engine.onError((error) => {
	if (error instanceof SsePushError && error.status === 401) return signIn();
	if (error instanceof SyncEngineError) return report(error);
});
```

[`packages/store/src/errors/`](../../packages/store/src/errors/) and its entries in [`packages/store/tsdown.config.ts`](../../packages/store/tsdown.config.ts) show the smallest complete setup.

## Alternatives considered

**Built-in errors with descriptive messages.** This needs no extra files or exports. We rejected it because callers can only tell failures apart by matching messages, and there's nowhere to put typed data such as a status code.

**One class per package with a `code` field**, the way Node.js sets `err.code`. Apps would import a single class, and the codes would be a string union. We rejected it because data that only some codes carry would need an optional field on the shared class, or a check of the code followed by a cast to reach it. A subclass carries exactly its own fields, and `instanceof` narrows to it in one step.

**One shared `GoodstateError` base for the whole repository**, in a package of its own. Apps could catch anything from goodstate with one check. We rejected it because every package would then depend on that extra package only to provide a catch-all that apps haven't needed. A base per package already lets callers catch by package.

**Re-exporting errors from the main entry.** Imports would be shorter, as in `import { StoreError } from "@goodstate/store"`. We rejected it because most apps never catch a specific error. Keeping errors on their own subpath exports keeps the main entry and its types small, and importing an error is something an app opts into.

## Consequences

Callers can tell failures apart with `instanceof` and read typed data from them, without depending on message text. Messages are free to improve without breaking anyone. Logs show the specific class name.

Replacing a built-in with a package error is a breaking change for code that checks `instanceof TypeError`, so it ships with a migration note, as the [`@goodstate/store` changelog](../../packages/store/CHANGELOG.md) did for `SchemaUnsupportedError`. Imports are longer, and a caller that checks both a specific error and its base imports two paths.

Adding an error takes a new file, a new entry in `tsdown.config.ts` and a `pnpm build` to rewrite `exports`. Forgetting the entry leaves the error thrown but impossible to import from the published package. `pnpm build` runs [publint](https://publint.dev/) and [Are the Types Wrong](https://arethetypeswrong.github.io/), but they can't tell that an entry is missing, so reviewers check it.

`instanceof` holds only while the app has one copy of each package. If a package manager installs two versions side by side, an error from one copy fails the `instanceof` check against the other. `error.name` still matches in that case.
