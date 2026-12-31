---
author: Petr Chalupa
date: 2026-12-29
---

# ADR-44: Let shapes read their own values

Amends [ADR-35](ADR-35-merge-maps-as-grow-only-maps.md), [ADR-37](ADR-37-hide-crdts-behind-schema-typed-values.md) and [ADR-38](ADR-38-describe-the-store-root-with-schema.md).

## Context

`Store.query` and `Store.mutate` hand application code the state type that the schema infers. Until now a type cast in [`store.ts`](../../packages/store/src/store.ts) made that promise in both methods. Those casts were the only two exceptions to the no-casts rule in [AGENTS.md](../../AGENTS.md), and [ADR-37](ADR-37-hide-crdts-behind-schema-typed-values.md) left them as open follow-up work.

The compiler couldn't make the promise itself. The store built a tree of projectors from the schema ([ADR-35](ADR-35-merge-maps-as-grow-only-maps.md)). The tree knew the schema at runtime, but its types had lost it, so every projector returned `unknown`. `Infer` was a [conditional type](https://www.typescriptlang.org/docs/handbook/2/conditional-types.html) over the shapes, and TypeScript doesn't resolve one for a type parameter. While `Store` is generic, it rejects even a correct `string` as `Infer<StateSchema>`.

The promise also wasn't always true. `Store.merge` checks an entry's kind and never a register's value ([ADR-42](ADR-42-export-backups-as-self-describing-json.md)), so that builds on different schemas can pass on each other's values. A `number()` could hold `"5"`, and then `count + 1` gave `"51"`. An enumeration could hold a literal that only a newer build declares, while its type ruled that out. The example board crashes on such a literal in scenario 15e of the [evaluation protocol](../../evaluation/protocol/protocol.md).

Drafts add a constraint of their own. Since [#145](https://github.com/pchalupa/goodstate/pull/145) a draft is a tree of [proxies](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy) that copy an entity only when the recipe reads it. TypeScript types a proxy by the object it wraps, and that object started out empty.

## Decision

We will type each shape by the value it describes and let it read that value itself.

In `@goodstate/schema`, [`Shape<Value>`](../../packages/schema/src/shape.ts) gets two methods. `createDefault()` returns a new default value, and `read(source, reader)` returns the value that `source` holds. A `Reader` knows how to get at one kind of stored data and has a method for each kind of value: `scalar`, `list` and `map`. A shape calls the method that fits it and passes along the shapes of its items or properties, so the reader reads the values inside the same way. A `Schema` reads the state like an object. `Readable<Value>` is the interface schemas and shapes share, and the pair is named like `Decoder` and `Decodable` in `@goodstate/entities`.

In `@goodstate/store`, two readers take the place of `createProjector` and its three projector classes. [`Projector`](../../packages/store/src/projections/projector.ts) returns the frozen snapshots for `query`, and [`Draft`](../../packages/store/src/projections/draft.ts) returns the proxies for `mutate`. The write side keeps `createReconciler` and its tree.

Three things now back the state type instead of the casts:

- **The compiler** checks lists and objects, because their items and properties are read with their own shapes.
- **A runtime check** covers every scalar. A reader returns it as `unknown`, and [`ScalarShape.matches`](../../packages/schema/src/scalar-shape.ts) decides whether it fits.
- **Complete defaults** give a draft its type. The proxy of an object wraps a copy of the shape's defaults, so it has every property from the start, and a list has its full type even while it's empty. The real values still load when the recipe first reads them.

One link stays invisible to TypeScript: that a type parameter describes the type `Infer` gives for it. `new Store()` therefore asks its caller for `StateSchema & Readable<Infer<StateSchema>>`, and `object()`, `array()` and `new Schema()` ask for the same kind of proof. Every concrete schema satisfies it. Only a function that is generic over its schema or shapes has to pass it on.

A stored value that doesn't fit its shape stays stored, and other replicas still get it. What the app sees depends on the shape:

- An enumeration shows any string. One that it doesn't declare has the type `UndeclaredLiteral`. Only the store returns that type, so assigning a misspelled literal is still an error.
- Any other scalar shows the default until a recipe writes another value.

Writes follow the same check. A field keeps its value when a recipe assigns a scalar that doesn't fit, such as `NaN` or `undefined`. In a list, such an item becomes the default, because single values in a list are matched by position and have no old value to keep. A recipe also writes back only the fields it read or wrote.

## Alternatives considered

**Keep the casts.** Consumers would have nothing to change. We rejected it because the type would still promise what a stored value can break. Generic overloads, or a type guard that checks nothing, would only hide the same cast.

**Check each snapshot against the schema.** Shapes would keep their types, and a guard would walk every new snapshot. We built it, and both casts were gone. We rejected it because a draft could then start only from a finished snapshot. The first write to 1,000 rows that nothing had read went from 12 µs to 1 ms. A recipe that called `mutate` again and then pushed to the same list also lost the row the inner call had added.

**Fill a draft before the recipe runs.** This is the simplest way to give it a complete type. We rejected it because selecting one of 1,000 rows went from 2 µs to 222 µs.

**Reject a value that doesn't fit.** We rejected it because one literal from a newer build would make every `query` throw on the older ones.

**Show an undeclared literal as the default.** The inferred type of an enumeration could then stay as it was. We rejected it because the default gets written back. An older build that copies a row with `review` would store `todo` in the copy. Removing an item from a list of enumerations would do the same to every undeclared literal behind it. Both changes would reach every replica.

**Type an undeclared literal as `string & {}`.** Consumers wouldn't need to learn a new type. We rejected it because every misspelled literal would then compile.

## Consequences

The store has no casts left, and nothing in it is exempt from the rule. A mistake in how a list, an object or a scalar is read is now a type error. TypeScript doesn't check what a proxy trap returns, so that part rests on review: a [`Tracker`](../../packages/store/src/projections/tracker/tracker.ts) returns only values it has typed before.

This is a breaking change to `@goodstate/schema` and `@goodstate/store`. Code that expects only the declared literals of an enumeration has to handle the rest, and an exhaustive `switch` needs a default branch, because `UndeclaredLiteral` is always left over. Generic functions have to ask for the proof above, and the compiler error names the type to add. The classes keep the constraints of their type parameters, so a type such as `ObjectShape<Properties>` compiles as before. A function that adds properties of its own to a type parameter can't call `object()` on the result anymore. It has to return the properties and let its caller call `object()`.

The types help an app with undeclared literals only if it asks for the declared ones. A lookup object whose keys are `(typeof status.literals)[number]` makes an unchecked lookup an error. One whose keys are `Infer<typeof status>` still compiles, so the example board still crashes in scenario 15e. TypeScript also keeps `UndeclaredLiteral` in the type after a check such as `status === "todo"`.

`Infer` is no longer the closed list from [ADR-38](ADR-38-describe-the-store-root-with-schema.md). A new shape brings its own type and reads its own value. If it describes a single value, it needs a branch only in the JSON Schema conversions. A new kind of object or list also needs a reconciler, and maybe a method on `Reader`. `Infer` still spells out the properties of an object, although `Values` does the same, because editors then show `{ title: string }` instead of `Values<{ title: StringShape }>`.

Lists of single values keep one gap. After an app changes the type of their items, which we don't support, every stored item shows the same default. Removing one of them then drops the last stored item instead.

Two bugs are gone. `NaN` used to reach other replicas as `null`, and `undefined` made their `merge` throw. A recipe that called `mutate` on the same store could undo the inner change to a field it had never touched.

Drafts stay lazy. On 2026-12-31 we ran [`store.bench.ts`](../../packages/store/src/store.bench.ts) on one machine, and each benchmark took between 0.53 and 1.04 times as long as before. The price is a misleading `console.log(draft)`: it prints the object behind the proxy, which shows the default of every field the recipe hasn't read. `JSON.stringify(draft)` prints the real values.

`Reader` is public, because `read` takes one, although only the store implements it. Changing it later is a breaking change.
