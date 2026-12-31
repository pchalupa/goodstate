# Watch entities from the store

Parts marked "(my call)" are choices the design discussion didn't cover. The rest was decided there or follows from it.

Update, 2026-12-27: the spike described below was kept as the implementation. [ADR-43](../../decisions/ADR-43-make-the-store-the-delegate-of-every-entity.md) records the decision.

Update, 2026-12-28: after review, the store's set of changed fields became a class, `ChangePublisher`. It moved to `packages/store/src/observation/` together with the delegate class, and a review on 2026-12-30 removed it again.

Update, 2026-12-29: after review, the projections moved off the delegates. `ProjectionCache` now keeps them itself, in a `WeakMap`, and is only told which containers changed. For part of that day they sat in a `KeyedCache`, a generic class added to `@goodstate/cache`, and a second review dropped that class again. The sections below describe the final version. [Where the projections live](#where-the-projections-live) has the options and their cost.

Update, 2026-12-30: after review, collecting the changed fields moved out of `ChangePublisher` into a general class, `NotificationQueue` in `@goodstate/observable`. A later review the same day removed the publisher, so `Store` holds the queue and calls the listeners itself. [Where the changed fields are collected](#where-the-changed-fields-are-collected) has the options.

Update, 2026-12-30: after another review, the rule for what a change means moved from the delegates into `Store`. A delegate now only keeps its place in the tree, and reports each change through a context object. [Where the rule for a change lives](#where-the-rule-for-a-change-lives) has the options. A delegate is also made and attached in one step now, which [How a delegate is attached](#how-a-delegate-is-attached) describes.

Update, 2026-12-30: a further review renamed the delegate class from `ContainerDelegate` to `EntityDelegate`, the name of the interface it implements. [The entity delegate](#the-entity-delegate) has the names that were considered.

Update, 2026-12-30: the last review changed what listeners get. `onChange` passes the names of the changed fields instead of their encoded entries, and `store.encode(roots)` returns the entries. [ADR-46](../../decisions/ADR-46-report-changed-roots-by-name.md) records that decision and amends ADR-18. [Reporting changed fields](#reporting-changed-fields) describes the result.

Update, 2026-12-31: after review, `Store.encode` looks the named roots up itself instead of encoding a filtered copy of the root map. [How `encode` picks the roots](#how-encode-picks-the-roots) has the options.

Update, 2026-12-31: after another review, the sync engine keeps the names of all roots in a constant of its constructor, not in a field. [Where the sync engine keeps the names of all roots](#where-the-sync-engine-keeps-the-names-of-all-roots) has the options.

Update, 2026-12-31: after a third review that day, `Store` no longer holds the `ProjectionCache`. `createProjector` creates it, and the store drops projections through its projector. [Who holds the cache](#who-holds-the-cache) has the options.

Update, 2026-12-31: after a fourth review that day, a delegate looks for new children in the entity that changed, and gives a delegate to each child that has none. [Which children get a delegate](#which-children-get-a-delegate) has the reasons.

Update, 2026-12-31: after a fifth review that day, `attach` has a new delegate take on the children, not the constructor. [How a delegate is attached](#how-a-delegate-is-attached) has the reason.

Update, 2026-12-31: after a sixth review that day, the rule for what a change means has no case for the root map itself. [What a change means](#what-a-change-means) has the reason.

Update, 2026-12-31: `main` got a package for queues, `@goodstate/queue`, and was merged into this branch. After a seventh review, `UniqueQueue` in that package replaces `NotificationQueue`, and the store calls the listeners itself. The outbox of the sync engine uses `BatchQueue`. [Where the changed fields are collected](#where-the-changed-fields-are-collected) has the options.

## Intent

Every [`Entity`](../../../packages/entities/src/entity.ts) keeps a `revision` counter that only the store reads. [`ProjectionCache`](../../../packages/store/src/projections/projection-cache.ts) compares it to decide whether the frozen value it built for `Store.query` is still good. The entity code already says the counter is in the wrong place:

```ts
// TODO: This should not be concert on entities. Consider moving it to state.
#revision = 0;
```

The counter has a second cost. A container's counter has to move when anything under it changes, so every `GMap` and `RGA` makes itself the delegate of its children and reports their changes as its own.

This change moves all of that into the store. The design discussion set three rules, one after another:

1. The counter doesn't belong on the entity.
2. An entity shouldn't know its parent.
3. An entity shouldn't care about the path to a change.

I read them as one rule: an entity only says "I changed", and everything about where it sits belongs to the store.

Terms used below:

- A **container** is an entity that holds other entities: a `GMap` or an `RGA`.
- A **register** is an `LWWRegister`, which holds a plain value.
- A **projection** is the frozen plain value `Store.query` returns for a container.
- A **top-level field** is an entity directly in the store's root map. The code calls it a root. Changes are reported and synced per top-level field, never in smaller parts.

## Goals

1. `Entity` has no `revision` and nothing else that only a reader needs.
2. An entity reports only its own change. `GMap` and `RGA` don't pass on their children's changes, and they never assign or clear a child's `delegate`.
3. `Store` behaves the same from outside. `query` returns the same values, and unchanged parts keep their reference between calls. `onChange` reports the same top-level fields, with one exception for a `mutate` inside a recipe, described under [Entities that leave the tree](#entities-that-leave-the-tree). `mutate`, `merge` and `encode` don't change. Update, 2026-12-30: ADR-46 went further than this goal and changed `onChange` and `encode`.
4. Reads get faster and writes stay about the same. [Measurements](#measurements) has the numbers, including the cases that got slower. Update, 2026-12-29: the review gave part of the read gain up to keep the projections inside `ProjectionCache`. The first version read about a third faster than before, and the final one reads about a fifth faster.

## Non-goals

- Reporting a change more finely than its top-level field.
- A public way to watch a whole entity tree without a store. After this change, a delegate on a container hears only that container.
- Detaching the store from entities that leave the tree. See [Entities that leave the tree](#entities-that-leave-the-tree).

## Anti-goals

- An entity that knows its parent, a path, or anything else about its place in a tree. Two earlier designs were turned down for this.
- A lookup in a store-side map for every level of every write. That made the path design about 5% slower on bulk updates. Update, 2026-12-29: the review accepted this cost. Dropping a projection is now one lookup in the cache for each level that has one.
- A child that enters the tree without the store hearing its later changes. That would mean a stale read, or a change that never reaches `onChange` and so never syncs.

## Constraints

- [ADR-12](../../decisions/ADR-12-report-changes-to-a-single-delegate.md) still holds for delegates in general: an entity has one delegate, a new delegate replaces the old one, and the new value is readable when the call arrives. This change takes back two parts of it: the `child` argument, and containers acting as their children's delegates.
- The store takes the delegate slot of every entity in its tree. Nothing else can observe those entities, and nothing else can reach them, because `Store` never hands an entity out.
- Every write to the live tree happens inside `Store.#commit`: through the reconcilers for `mutate`, and through `entity.merge` for `merge`.
- CI measures benchmarks with CodSpeed in simulation mode, which turns off V8's optimizing compilers. A local `pnpm bench` leaves them on, so the two can disagree.
- All `@goodstate/*` packages release together, and a major release is already pending (`.changeset/hash-private-members.md`).
- `AGENTS.md` applies: no type casts, no `any`, `if` over ternaries, delegate method names, one-line JSDoc.

## Approaches

| Approach                                                                                                                                                                                                                                                      | Trade-off                                                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Parent link.** Each entity points at its parent and marks the entities above it as changed.                                                                                                                                                                 | Fast and small. Turned down: an entity shouldn't know its parent.                                                                                                                                                      |
| **Path in the notification.** Each container adds itself to a path as the change travels up, and the store clears its cache along that path.                                                                                                                  | Built as a spike, and it passed every test. The store has to find each level in a map on every write, so bulk updates got about 5% slower. Turned down: an entity shouldn't build or carry a path.                     |
| **The store goes by its own writes.** Entities stay as ADR-12 describes them, minus `revision`. The reconcilers tell the cache what they wrote. After a merge the store only knows the top-level field, so it checks that whole field again on the next read. | The smallest change to entities. The read after a merge into 1,000 rows goes from 36 µs to 130 µs. Local writes are only right if every reconciler reports, and the store gets two ways to mark a projection as stale. |
| **The store watches every entity itself.** Containers stop passing changes on. The store puts its own delegate on every entity.                                                                                                                               | Rewrites part of ADR-12 and moves the tests of passing changes on from entities to the store. The store has to list a container's children. The store learns exactly which containers changed, after a merge too.      |

**Chosen: the store watches every entity itself.** It's the only approach where the entity knows nothing about its surroundings and the store still learns exactly which containers changed.

## Design

### Entities

```ts
export interface EntityDelegate {
	entityDidChange(entity: Entity): void;
}

export abstract class Entity<Value = unknown> implements Delegatable<EntityDelegate>, Encodable {
	public delegate?: EntityDelegate;

	protected didChange(): void {
		this.delegate?.entityDidChange(this);
	}
}
```

Removed:

- `Entity`: `#revision`, the `revision` getter, the TODO and TBD comments about them, and the `child` argument of `didChange` and `entityDidChange`.
- `GMap`: `implements EntityDelegate`, the `entityDidChange` method, and every line that assigns or clears a field's `delegate`. Those are in the constructor, the `current` setter and `merge`.
- `RGA`: `implements EntityDelegate`, the `entityDidChange` method, the `item.delegate = this` in `#adopt`, and the detach in `#bury`.

Each kind still calls `didChange()` when it changes itself. A register does when it's written, or when a remote write wins a merge. A map does when a field is replaced or adopted. A list does when rows are added, removed or moved, or when a merge brings new positions or tombstones.

The store depends on one rule that today's code already follows: **a container reports its own change whenever it takes in a new child.** That covers the `GMap.current` setter, `GMap.merge` when it adopts a field, the `RGA.current` setter and `RGA.merge`.

### The entity delegate

`EntityDelegate` is a new internal class in `packages/store/src/observation/entity-delegate.ts`. It implements the interface of the same name from `@goodstate/entities`. The package doesn't export it.

There is one instance per container. It's the delegate of that container and of every child in it that isn't a container itself. So a register reports straight to the delegate of the map or list it sits in.

Elsewhere in the repo an owner assigns an object literal to a `delegate` slot. Here a class instance goes into `entity.delegate`, for two reasons. Each delegate has to keep its place in the tree, and a register needs no object of its own.

The class is named after that job. Swift has no rule for naming the class that adopts a delegate protocol, and Apple's own examples go both ways. A class with another main job keeps its own name, like `DiceGameTracker` in the [Swift book](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/protocols/#Delegation). A class that exists to be the delegate is named for it, like `MyDelegate` in Apple's [article on delegates](https://developer.apple.com/documentation/swift/using-delegates-to-customize-object-behavior). This class exists to be the delegate.

The name changed twice. The spike called the class `Watcher`, and the first review made it `ContainerDelegate`. A review on 2026-12-30 asked for another name. `ContainerDelegate` had three weak points. The store's README calls the store itself a state container, so the name can be read as the delegate of the store. It looks like `ConnectorDelegate`, which the sync engine and the connectors use. And elsewhere in the repo, `<Name>Delegate` stands next to a type called `<Name>`, such as `OutboxDelegate` next to `Outbox`, and there's no `Container`. I proposed `BranchDelegate`, `NodeDelegate`, `CollectionDelegate` and `ParentDelegate`. The review chose a fifth name, `EntityDelegate`: the class is the delegate of entities. A file can't import a name that it declares itself. One way out was to drop `implements`, which the compiler doesn't need, because it checks the class where `attach` assigns it to `entity.delegate`. The review kept `implements`, so `entity-delegate.ts` imports the interface under another name, `EntityDelegateInterface` (my call).

A delegate holds four things:

- the container it's the delegate of,
- the delegate of the container above it, which the root doesn't have,
- the top-level field it is or sits under, which the root doesn't have either,
- an `ObservationContext`, through which it reports to the store.

It works the field out itself. A delegate directly under the root takes its own container, and any other takes the field of the delegate above it.

This is the code as it stands. The private parts are the builder's to change.

```ts
/** What the store gives the entity delegates of its tree */
export interface ObservationContext {
	/** Takes a change of `entity`, with the delegate that heard it */
	report(entity: Entity, delegate: EntityDelegate): void;
}

/** The store's delegate on one container and on the registers directly in it */
export class EntityDelegate implements EntityDelegateInterface {
	/** Container this is the delegate of */
	public readonly entity: Entity;
	/** Delegate of the container above, which the root has none of */
	public readonly parent: EntityDelegate | undefined;
	/** Top-level entity the container is or sits under, which the root has none of */
	public readonly field: Entity | undefined;

	readonly #context: ObservationContext;

	private constructor(entity: Entity, context: ObservationContext, parent?: EntityDelegate) {
		this.entity = entity;
		this.parent = parent;
		this.#context = context;

		if (parent) this.field = parent.field ?? entity;
	}

	/** Gives `entity` and every container below it a delegate of its own */
	public static attach(entity: Entity, context: ObservationContext, parent?: EntityDelegate): void {
		const delegate = new EntityDelegate(entity, context, parent);

		entity.delegate = delegate;
		delegate.#adoptChildren(entity);
	}

	public entityDidChange(entity: Entity): void {
		this.#context.report(entity, this);
		this.#adoptChildren(entity);
	}

	/** Becomes the delegate of each child of `entity` that has none, or gives it one of its own when it's a container */
	#adoptChildren(entity: Entity): void {
		if (GMap.is(entity) || RGA.is(entity)) {
			for (const child of Object.values(entity.current)) {
				if (child.delegate === undefined) {
					if (GMap.is(child) || RGA.is(child)) {
						EntityDelegate.attach(child, this.#context, this);
					} else {
						child.delegate = this;
					}
				}
			}
		}
	}
}
```

`ObservationContext` follows [`ReconcileContext`](../../../packages/store/src/reconciliation/reconciler.ts), which the reconcilers already use: an interface with the functions the store provides. The store makes one context, and every delegate in its tree shares it. The two names, `ObservationContext` and `report`, are my call.

A delegate does two things when it hears a change:

1. **It reports the change.** It passes on the entity that changed, with itself. The store decides what the change means (see [What a change means](#what-a-change-means)).
2. **It takes on new children.** It goes through the children of the entity that changed and gives a delegate to each one that has none. A container gets a delegate of its own, which does the same for its children. Anything else reports to this one. A register has no children, so its change ends here.

Step 2 is why the rule in [Entities](#entities) matters. A child has a delegate from the moment its container reports the change that brought it in.

The delegate finds children through `GMap.current` and `RGA.current`, so fields the schema doesn't declare get a delegate too. Their changes are recorded like any other, which keeps them moving to other replicas.

### How a delegate is attached

A delegate is made and put into its entity's slot in one step, `EntityDelegate.attach(entity, context, parent)`. The constructor is private, so there's no other way to make one. A delegate therefore can't sit in the slot of another entity than the one it holds, or in none. `Store` calls `attach` once, for its root. Each delegate calls it for a child container that has no delegate yet.

The last thing `attach` does is to have the new delegate take on the children. The constructor did that until a review on 2026-12-31, so making a delegate also wrote to the `delegate` slots of other entities. Now the constructor only fills the delegate's own fields. The loop stays in a method of its own, because a delegate needs it again when its container changes.

A review on 2026-12-30 asked how to attach a delegate without passing the entity to its constructor. The delegate can't do without its container. A register reports only itself, and its delegate is the one thing that knows which container it sits in. The store needs that container to drop its projection. So the question was how the container gets in, and there were three ways:

| Approach                                                                                                               | Trade-off                                                                                                                                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **One static `attach` step, and a private constructor.**                                                               | The entity is named once per attach. The constructor still takes it, but only `attach` calls it. It's the first private constructor in the repository.                                                                                         |
| **Bind after creation.** `new EntityDelegate(context, parent).attach(entity)` stores the entity and fills the slot.    | For a moment the delegate has no container. `entity` would be typed as possibly missing, and the store's rule would need a guard for a case that never happens.                                                                                |
| **The delegate never holds its container.** It tells its own container from a register by the kind of entity it hears. | The cache would have to drop projections by delegate, so it would be keyed by what sits in `entity.delegate`, as in the first version. `field` would return as an argument, and taking on the children at creation would need a separate call. |

**Chosen: the static `attach` step.** The review picked it.

A fourth way was dropped early: an entity that tells its delegate when it's assigned. It needs a setter in `@goodstate/entities`, so the public API would change for the store's sake, and a register would announce itself to its container's delegate too.

### Which children get a delegate

Until a review on 2026-12-31, a delegate looked for new children only when the entity that changed was its own container. It then checked that each child had the right delegate: this one for a register, or one directly below it for a container. The review suggested to use the entity from the report, and to check only whether a child has a delegate at all.

- **The entity from the report.** A delegate hears its container and the registers directly in it. A register has no children, so there's nothing to go through, and the comparison with the container isn't needed.
- **Any delegate counts.** This is right as long as an entity comes into the tree without a delegate and stays in the container it came into. Both hold today. The reconcilers and the codec make new entities, and [a row moved to another list is copied](#entities-that-leave-the-tree). In a convergence evaluation with 1,000 runs, the delegates went through 991,118 children, and none of them had a delegate from elsewhere.

The trade-off is that a delegate no longer notices an entity that changes its container. Such an entity would keep its old delegate, and the store would record the field it left. One store test moves a row to another list and edits it there, so it fails if the store ever starts to move the entity itself.

The review also expected that a delegate could then do without its container. It can't. The store reads `delegate.entity` to drop the projection of each container on the way up, and a register doesn't say which container it's in.

The method was called `#adopt`. With a parameter, `#adopt(entity)` would read as if the entity itself were adopted, so it's `#adoptChildren` now (my call).

### What a change means

Every report ends in one function. `Store` writes it where it attaches the root's delegate, in the constructor:

```ts
EntityDelegate.attach(this.#root, {
	/** Drops the projections a change of `entity` made stale and queues the top-level field it happened under. */
	report: (entity, delegate) => {
		let stale: EntityDelegate | undefined = delegate;

		while (stale && this.#projector.invalidate(stale.entity)) stale = stale.parent;

		this.#changedRoots.add((delegate.field ?? entity).key);
	},
});
```

It does two things:

1. **It drops projections.** It has the cache drop the projection of the delegate's container and walks up, dropping each one until it meets a container that has none. Stopping there is safe. The store builds projections from the root down and stores a container's projection only after its children's. So a container without a projection sits under containers that have none either. The one exception is a container that isn't part of the projection above it, such as a field the schema doesn't declare, and its changes don't affect that projection.
2. **It records the field.** It adds the name of the top-level field that changed to the store's queue. A top-level field's key is its name in the schema. The field is the one the delegate sits under. For a register directly in the root, it's the register itself.

The store reads `entity`, `parent` and `field` from the delegate, so those three are public, read-only properties.

Until a review on 2026-12-31, the rule had a case for the root map itself: when that changed, it recorded nothing. The case is gone, because the root map never changes. `Store` makes it in the constructor and doesn't write to it after that. `mutate` writes to registers and lists, and `merge` merges into the top-level fields. In a randomized check of about 780,000 changes, none came from the root map, and the rule recorded the same name with and without the case.

The trade-off shows if the store ever writes to the root map. `onChange` would then report `state`, the map's own key, instead of a field. The old case wouldn't help either, because a change it skipped would never sync.

### Where the rule for a change lives

Until 2026-12-30, the delegate held this rule. A review found that its constructor took too many arguments, and asked to split the class. There were three places for the rule:

| Where                                                            | Trade-off                                                                                                                                                              |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **In the delegate.** The version until then.                     | Each delegate acts on a change itself, so it needs the cache and the queue. That made five constructor arguments. The rule sits in a small class, away from the store. |
| **In a `ChangeAggregator` between the delegates and the store.** | The delegate gets three arguments and knows neither the cache nor the queue. The rule still sits outside the store.                                                    |
| **In `Store`.**                                                  | The same three arguments, and no new class. The rule sits in the constructor, where the delegates are attached.                                                        |

**Chosen: in `Store`.** The rule is an important part of the store, and the review found it hidden anywhere else. The review also suggested the context object.

The review asked if the aggregator could be a general helper too. The general parts already are: `Observable` tells many listeners, and `UniqueQueue` holds changes back. What's left are two rules of this store, and a general class could only take them as functions from its caller.

### Reading

`ProjectionCache.ensure(entity, build)` keeps its signature, so the projectors read as before (my call). The cache gets one more method, `invalidate`, which the store reaches through its projector.

```ts
#entities = new WeakMap<object, Entity>();
#projections = new WeakMap<Entity, object>();

public ensure(entity: Entity, build: () => object): object {
	let value = this.#projections.get(entity);

	if (value === undefined) {
		value = build();

		Object.freeze(value);
		this.#entities.set(value, entity);
		this.#projections.set(entity, value);
	}

	return value;
}

public invalidate(entity: Entity): boolean {
	return this.#projections.delete(entity);
}
```

The cache keeps one projection per container in a `WeakMap`, so a projection goes away with its container. `invalidate` tells whether there was a projection to drop, and the store uses that answer to stop its walk up the tree.

`createProjector` creates the cache and hands it to the projectors of its tree. `Store` holds only the root projector, and the delegates know neither. [Who holds the cache](#who-holds-the-cache) has the options.

Two things follow:

- **A tree without delegates keeps its first projections** (my call). Nothing tells the cache to drop them, so a read after a change returns the old values. Only tests read such trees, and the ones that change a tree first give it a delegate that drops them.
- **One cache serves one projector tree.** A projection is kept per entity, not per entity and projector. Two projector trees with different schemas can't share a cache. `Store` has exactly one of each.

### Where the projections live

The first version kept each projection on its container's delegate, and `ProjectionCache` found the delegate through `entity.delegate`. A read then needed no lookup. The review moved the projections out of the delegate, because a class that observes changes shouldn't also hold what another class caches. I built and timed four places to keep them:

| Where                                                                                                   | Trade-off                                                                                                                                                                                                                             |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **On the delegate.** The first version.                                                                 | The fastest, with no lookup on a read or a write. The delegate holds the cache's state.                                                                                                                                               |
| **In a plain `WeakMap` in `ProjectionCache`.**                                                          | One lookup per container on a read, and one per level on a write. No new class.                                                                                                                                                       |
| **In a `KeyedCache` in `ProjectionCache`.** `KeyedCache` was a new generic class in `@goodstate/cache`. | The same lookups, plus one more function per read, because `ProjectionCache` wraps `build` to freeze a new projection. A generic cache also has to take any value, so it needs a way to tell a kept `undefined` from a missing value. |
| **In one `InvalidatableCache` per container.** That class is already in `@goodstate/cache`.             | One more object per container, which is 32 bytes per row. Its `invalidate()` doesn't tell whether there was a value, so every change walks up to the root. Reads take as long as before this change.                                  |

**Chosen: the plain `WeakMap`.** The first pick was the `KeyedCache`, for readability: caching would follow one pattern across the packages. It was built, and a second review dropped it. That review asked to inline the helper that told a kept `undefined` from a missing value. The helper was a type guard, so it could only go together with one of two things: a limit on the values the cache takes, or a wrapper object per value, which made reads about 19% slower. The review then dropped the class and put a `WeakMap` into `ProjectionCache`. That cache keeps only objects, so `undefined` can simply mean that nothing is kept. It also reads faster than through the `KeyedCache`.

Reading 1,000 rows after a change, in processes that run only this benchmark, one build per process. Each number is the median of 15 processes, or of 9 with CI's flags:

|              | Before this change | On the delegate | Plain `WeakMap` | `KeyedCache` | `InvalidatableCache` per container |
| ------------ | ------------------ | --------------- | --------------- | ------------ | ---------------------------------- |
| Optimizer on | 20.7 µs            | 14.4 µs         | 18.5 µs         | 19.6 µs      | 21.3 µs                            |
| CI's flags   | 95.7 µs            | 74.1 µs         | 68.1 µs         | 80.9 µs      | 86.7 µs                            |

With the optimizer on, the extra function is the whole difference between the plain map and the `KeyedCache`: a version without it read as fast as the plain map. With CI's flags V8 doesn't inline, so the extra call costs as well.

These five were scratch builds made for the comparison. [Measurements](#measurements) has the numbers of the final code.

### Who holds the cache

`createProjector` creates one cache for its tree of projectors. `Store` holds only the root projector. To drop a projection it calls `invalidate` on that projector, and the projector passes the call on to the cache, as it already did with `identify`.

Until a review on 2026-12-31, `Store` created the cache itself, handed it to `createProjector` and called `invalidate` on it. The review found the cache odd next to the projector in the store, and asked whether it could move into the projectors. There were three ways:

| Approach                                                                                                                 | Trade-off                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`invalidate` on the projector.** The projectors keep sharing one cache, and each of them passes `invalidate` on to it. | The store has one object for reading and doesn't know the cache. Each of the three projectors gets a one-line method, and a change makes one more function call per container level.                                                                            |
| **A cache in each projector.**                                                                                           | `identify` and `invalidate` get a value or an entity from anywhere in the tree, so the root would have to search the projectors for the one that kept it. The freezing and the two lookups of `ProjectionCache` would repeat in the map and the list projector. |
| **Leave the cache in the store.**                                                                                        | Nothing changes. The store keeps two objects for reading, and makes one of them only to pass it to the other and to call `invalidate` on it.                                                                                                                    |

**Chosen: `invalidate` on the projector.** The review picked it. The method is on the `Projector` interface (my call), next to `identify`, so the register projector has it too, although it keeps no projections and nothing calls it there. The extra call isn't timed.

### Reporting changed fields

`Store` gives its root a delegate once, in the constructor, for as long as the store lives. Today it attaches a delegate to the root at the start of every commit and removes it at the end.

The changed fields pass through two objects, which the store also keeps for as long as it lives. A `UniqueQueue` collects their names, and an `Observable` calls the listeners with them. The `Observable` is the one `Store` has today. The queue replaces the set of changed fields that every commit builds.

```ts
readonly #changeObservable = new Observable<[roots: readonly string[]]>();
readonly #changedRoots = new UniqueQueue<string>();

constructor(schema: StateSchema) {
	// ...
	this.#projector = createProjector(schema);
	EntityDelegate.attach(this.#root, {
		report: (entity, delegate) => {
			// The listing under "What a change means" has this part.
		},
	});
}

public encode(roots: readonly string[] = Object.keys(this.schema.properties)): Encoded<Record<string, Encoded>> {
	const data: Record<string, Encoded> = {};

	for (const name of roots) {
		const root = this.#root.get(name);

		if (root) data[name] = root.encode();
	}

	return { key: this.#root.key, data, metadata: { kind: this.#root.kind } };
}

public onChange(listener: (roots: readonly string[]) => void): Unsubscribe {
	return this.#changeObservable.subscribe(listener);
}

#commit(work: () => void): void {
	try {
		work();
	} finally {
		const roots = this.#changedRoots.flush();

		if (roots.length > 0) this.#changeObservable.notify(roots);
	}
}
```

[`UniqueQueue`](../../../packages/queue/src/unique-queue.ts) is a general class in `@goodstate/queue`, so it knows nothing about entities. It has two methods:

- `add(item)` takes the name of a changed top-level field. The store calls it for each reported change. A name that's added twice is kept once.
- `flush()` empties the queue and returns the names. The store calls it at the end of every commit, and tells the listeners only if there are any names. The queue is empty before the first listener runs, so a listener that writes to the store gets a notification of its own, as today.

The store passes the names on to the `Observable`. Nothing is encoded there. A listener that needs the entries calls `store.encode(roots)`, and the sync engine does that when it sends a batch.

Until the last review of 2026-12-30, listeners got a record with one getter per changed field, as they still do on `main`. Each getter encoded its field on the first read and kept the result for the other listeners. The loop that built the record had one caller. The review liked it neither inside the queue's function nor in a private method, `#encodeLazily`, and asked for an alternative. [ADR-46](../../decisions/ADR-46-report-changed-roots-by-name.md) has the options and what the chosen one costs.

The delegates know neither the queue nor the `Observable`. They only report to the store.

`EntityDelegate` lives in `packages/store/src/observation/`, next to `projections/` and `reconciliation/`. That leaves `store.ts` as the only source file at the top of `src`. The "notifications" tests in `store.test.ts` cover the reporting, through `onChange`.

### Where the changed fields are collected

Until 2026-12-30, a class of the store, `ChangePublisher`, did three jobs. It collected the changed fields in a set, turned them into encoded entries, and called the listeners. A review compared it to two known patterns and asked to follow them more closely, with general helpers for the work that isn't specific to the store:

- An [Event Aggregator](https://martinfowler.com/eaaDev/EventAggregator.html) is one object that many sources report to and that listeners subscribe to. It may turn a source's event into a more general one. In the final code that object is the store.
- Apple's [`NotificationQueue`](https://developer.apple.com/documentation/foundation/notificationqueue) is a buffer in front of a notification center. It can hold notifications back, merge duplicates and post them later.

`Observable` already is the general half of an aggregator: many sources can call `notify`, and listeners `subscribe`. Nothing in `@goodstate/observable` held notifications back, so the queue was the missing general piece. There were three ways to split the work:

| Approach                                                                                                                                     | Trade-off                                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A general queue, and the publisher only publishes.** `NotificationQueue` collects, and `ChangePublisher` converts and calls the listeners. | Each object has one job, and `store.ts` only wires them. The store keeps a class of its own.                                                                                                                                                   |
| **A general queue, and no store class.** `Store` holds the queue and the `Observable` itself.                                                | One class less. The loop that builds the lazy record moves back into `store.ts`.                                                                                                                                                               |
| **One general class that collects, keeps the listeners and calls them.** The publisher made generic.                                         | No store class. It can only hand listeners the items it collected, so the store would turn them into encoded entries once per listener. The example server adds one listener per connected client, and each would encode the same field again. |

**Chosen: a general queue, and no store class.** The review first picked the queue and kept the publisher. Then the rule for a change moved into `Store`, and another review removed the publisher too. It was down to one loop and one call, and it was the only step between a reported change and the listeners outside `store.ts`. I also tried the loop as a public `encodeAll` method of `Codec`. The review kept it in the store, until ADR-46 made it unnecessary.

The third approach would work now, because listeners get exactly what the queue collects. I kept the queue and the `Observable` apart (my call). `Observable` also serves events that nothing holds back, such as the errors of a sync engine.

Until 2026-12-31 the queue was a class called `NotificationQueue` in `@goodstate/observable`. It was made with a function, and called it with all items on every flush. Then `main` got `@goodstate/queue`, a package with two queues for async work, and a review asked to use its `BatchQueue`. There were three ways:

| Approach                                                                                                                     | Trade-off                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`UniqueQueue` in `@goodstate/queue`.** The same queue without the function: it collects, and its owner asks for the items. | All queues are in one package, and synchronous and asynchronous code can both use this one. The store makes the call itself, and has to check whether there are any names. The store is still its only user.                                                                |
| **`BatchQueue`.**                                                                                                            | The store needs no queue of its own. `BatchQueue` processes a batch only after the running synchronous code has ended, so `onChange` would become asynchronous. When we tried it, 17 of the 136 store tests failed, and the example server sent a client its own push back. |
| **Keep `NotificationQueue`.**                                                                                                | Nothing changes. The queues are in two packages, and this one can only notify.                                                                                                                                                                                              |

**Chosen: `UniqueQueue`.** The review picked it and kept `onChange` synchronous. It also asked for the same names in all queues. So the method is called `flush`, as in `BatchQueue`, the outbox and the sync engine, and no longer `drain`. Only the way out differs: `BatchQueue` hands the values to the function it was made with, and `UniqueQueue` returns the items. All three queues already had `add`, and the review kept it over `enqueue`. That name sounds as if every call put one more entry at the end, which is only true for `FifoQueue`.

The outbox of the sync engine does use `BatchQueue`, as it does on `main`. There it queues encoded entries, and here it queues names (ADR-46). `BatchQueue` keeps a value for every key, and a name has none, so the outbox stores `true` (my call). Two things changed with it, both on `main` first. The outbox has no `clear` method anymore: while the engine isn't connected, it rejects the batch, and the names wait until the next connection queues every root. And `flush()` waits only for the changes made before the call.

Collecting a changed field is still one call that ends in `Set.add`, as before.

### How `encode` picks the roots

`encode` takes the names of the roots to return, every root by default. It looks each name up in the root map and encodes that root, so the entries come in the order of the names. A name the map has no root for is skipped. The store puts the entries into the envelope of the root map itself: the map's `key`, the entries as `data`, and the map's kind in `metadata`.

The version that came with ADR-46 worked differently. It called `derive` on the root map with a function that kept the named roots, and encoded that copy. A review on 2026-12-31 kept the method's signature and result, and asked for another way to pick the roots, because `derive` did nothing there but filter. It also built a second map on every call, even when no names were passed, where `this.#root.encode()` was enough before. There were two ways:

| Approach                                                                                                                                | Trade-off                                                                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Look the roots up in the store.** One loop over the names, and the store builds the envelope.                                         | No other package changes. The store builds the envelope of an encoded map, which only `GMap.encode` did before. The entries follow the order of the names, where they followed the schema's order before.                  |
| **Let the map encode only the fields it's asked for.** `GMap.encode` takes an optional list of names, and the store passes its list on. | The store's body is one line, the envelope stays in one place, and the order stays the schema's. A public method of `@goodstate/entities` gets a parameter for a single caller, and its result holds only part of the map. |

**Chosen: look the roots up in the store.** The review picked it. One store test expected the schema's order and now expects the order of the names (my call). I found no caller in the repository that depends on the order.

Two more ways were dropped early. Encoding every root and picking from the result encodes roots nobody asked for. A `pick(names)` method on the map still builds a second map.

The loop writes each entry with a plain assignment. That's correct only as long as the root map can't hold a root named `__proto__`, and today it can't. The schema keeps a property of that name, but [`MapReconciler`](../../../packages/store/src/reconciliation/map-reconciler.ts) loses it when it creates the entities, on `main` as well. This change leaves that alone.

### Where the sync engine keeps the names of all roots

The sync engine uses the names of all roots in four places. It passes them to the connector's `open`. It queues all of them after it connects, and again after the connector reconnects. And it keeps only the declared roots of what it receives. Before ADR-46 the two pushes sent `replica.encode().data` and needed no names.

The version that came with ADR-46 kept the names in a private field, `#roots`, under a TODO that suggested a method on the schema that returns them. A review on 2026-12-31 wanted neither the field nor that method. There were two ways:

| Approach                                                                                                                                               | Trade-off                                                                                                                                                                                                                                                    |
| ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **A constant in the constructor.** The three callbacks that need the names are made there, and `#merge` reads the schema itself, as it does on `main`. | No field and no change to any API. The engine still keeps the list for as long as it lives, and `#merge` reads the schema again for every batch it receives.                                                                                                 |
| **The replica names its roots.** `Replica` gets a `roots` property in place of `schema`, and `Store` gets one too.                                     | The engine no longer reads a schema, and a hand-written replica gets simpler. `Store` gets a public property, `Replica` changes once more, and [ADR-38](../../decisions/ADR-38-describe-the-store-root-with-schema.md) says the engine reads `store.schema`. |

**Chosen: a constant in the constructor.** The review picked it. The constant is called `replicaRoots`, because the callbacks around it already take a parameter called `roots`.

A variant of the chosen way was to keep nothing and read `Object.keys(replica.schema.properties)` in each of the four places. One more way was dropped early: an "everything" entry in the outbox, so that a full push needs no names. The outbox would have to keep two kinds of pending work correct through failed batches, and the engine would still need the names for `open` and for the roots it accepts.

### Entities that leave the tree

A delegate doesn't detach from a row that's removed or a field that's replaced (my call). Three things make that safe:

- Nobody outside the store can hold an entity.
- A removed entity and its delegate can be garbage-collected together, because a delegate points up at its parent and never down at its children.
- A write to an entity that left the tree can't cause a stale read. The worst it does is one extra rebuild and one extra field in `onChange`.

The store makes such a write in one case: a recipe that changes the same store again before it returns. Here the outer commit writes into a row that the inner `mutate` already removed:

```ts
store.mutate((draft) => {
	draft.rows[3].label = "edited";

	store.mutate((inner) => {
		inner.rows.splice(3, 1);
	});
});
```

Today that write is silent, because `RGA` cleared the removed row's delegate. With this design the removed row's delegate still hears it, so `onChange` fires a second time with `rows`. The state is the same either way. No test or doc covers changing the store from inside a recipe, so I accepted the extra notification instead of adding a way to detach. Detaching would cost a pass over a list's previous rows on every list change, or a lookup on every write.

Everywhere else the store only writes to entities that are in the tree. `RGA` drops a removed row and ignores its key from then on. The reconcilers never replace a field of a map. A row moved to another list is copied.

ADR-12 asked for a guard before detaching a child, `if (item.delegate === this)`. With no detaching left in entities, there's nothing to guard.

### Tests

The spike ran the whole suite before any test was touched. 26 of 870 tests failed, in 6 files, and every one of them asserted the old contract. `store.test.ts` passed unchanged.

- **Entities.** The tests of passing changes on, and of who owns a child's delegate, go. New tests cover the new contract: a container leaves its children's delegates alone, a child's change reaches the child's delegate and not the container's, and a container reports when it adopts a child.
- **Store.** `EntityDelegate` gets its own tests: what it reports, its place in the tree, taking on adopted rows and fields, and keeping a row's delegate when the list around it changes. The store's own tests cover what a change means. One of them counts the cache's `invalidate` calls, because a walk that goes too far up doesn't show in anything the store returns. Projector tests that change a tree give it a delegate first. Update, 2026-12-31: that delegate drops the projections through the projector's `invalidate`, which has a test of its own. A new store test edits a row that moved to another list (see [Which children get a delegate](#which-children-get-a-delegate)). Reconciler tests that used `revision` to show that nothing was written compare `encode()` before and after. One store test covers the `mutate` inside a recipe from [Entities that leave the tree](#entities-that-leave-the-tree).
- **Queue.** Update, 2026-12-31: `UniqueQueue` has its own tests in `@goodstate/queue`. They cover repeats, the order, and that a flushed item comes back only after it's added again. The store's tests cover what happens to the names: one call per change, no call without a change, a listener that writes to the store, and work that throws.
- **Names.** Update, 2026-12-30: the store tests cover which names a listener gets, that `encode(roots)` returns only those roots, and that a change encodes nothing for a listener that doesn't ask. The outbox tests push names. A new engine test covers that roots changed behind a batch in flight are encoded once, as they are when they're sent. The browser test of the website's playground covers its connector, which reads the changes of a replica itself. Update, 2026-12-31: one of the store tests now expects the roots in the order they're asked for, and another checks the `metadata` of what `encode` returns.

### Docs and release

- A new ADR records this decision and amends ADR-12. ADR-12 gets an "Amended by" line at the top, like the two it already has.
- A Changeset marks `@goodstate/entities` as major. `Entity.revision` is gone, `entityDidChange` loses `child`, and containers no longer pass on their children's changes or manage their delegates. It tells anyone who watched a tree through its root to put a delegate on each entity they care about. `@goodstate/store` gets a patch entry for the faster reads.
- `@goodstate/store` no longer imports `@goodstate/cache`, so the dependency leaves `packages/store/package.json` and the lockfile. `pnpm clutter:check` fails until it does.
- `VersionedCache` leaves `@goodstate/cache`, with its test, its build entry and its README section, because the store was its only user. Update, 2026-12-27: the first version of this design kept it.
- Update, 2026-12-31: `@goodstate/queue` gets a minor entry for `UniqueQueue`, a build entry and a README section. The package's description no longer says that its queues are only for async work. `NotificationQueue` is gone from `@goodstate/observable`, with its entry.
- Update, 2026-12-30: ADR-46 records that listeners get names, and ADR-18 gets an "Amended by" line. `@goodstate/store` and `@goodstate/sync-engine` get a major entry each. The READMEs of both packages, the root README and three package skills describe the new listener.
- No package README, package skill or website page mentions the `EntityDelegate` interface or `Entity.revision`.

### Measurements

These numbers are for the code as it stands on 2026-12-30, with the projections in a `WeakMap` in `ProjectionCache` and the changed fields collected in a `NotificationQueue`. I built `main` and this branch and timed both with a script that runs the store benchmarks the way `store.bench.ts` does. Each process loads one build and runs every benchmark, and the builds take turns. Each number is the median of 15 processes, or of 20 with CI's flags, all on one machine. The 20 come from two passes of 10 with the builds in a different order. Each benchmark is a write and the read that follows.

**With the optimizer on.**

| Benchmark                        | `main`     | This branch | Change |
| -------------------------------- | ---------- | ----------- | ------ |
| reads 1,000 rows after a change  | 22.08 µs   | 17.63 µs    | −20.2% |
| selects a row in 1,000 rows      | 1.96 µs    | 1.75 µs     | −10.7% |
| updates every 10th of 1,000 rows | 97.5 µs    | 92.1 µs     | −5.6%  |
| creates 1,000 rows               | 890.0 µs   | 858.7 µs    | −3.5%  |
| finds a row by id in 1,000 rows  | 218.0 µs   | 210.7 µs    | −3.4%  |
| replaces all 1,000 rows          | 1,170.8 µs | 1,145.1 µs  | −2.2%  |
| removes a tag from 1,000 tags    | 495.8 µs   | 491.5 µs    | −0.8%  |
| removes a row from 1,000 rows    | 574.5 µs   | 574.3 µs    | 0.0%   |
| swaps 2 of 1,000 rows            | 359.7 µs   | 362.0 µs    | +0.6%  |
| appends a row to 1,000 rows      | 339.4 µs   | 342.3 µs    | +0.8%  |
| writes a field 4 levels deep     | 4.42 µs    | 4.50 µs     | +1.9%  |

**With CI's flags.** These are the flags of CodSpeed's simulation mode, `--no-opt --always-sparkplug --no-maglev`. CodSpeed counts simulated instructions and I measured time, so read this as the direction and rough size of what the PR's report will show.

| Benchmark                        | `main`     | This branch | Change |
| -------------------------------- | ---------- | ----------- | ------ |
| reads 1,000 rows after a change  | 97.3 µs    | 65.9 µs     | −32.3% |
| updates every 10th of 1,000 rows | 331.5 µs   | 302.3 µs    | −8.8%  |
| finds a row by id in 1,000 rows  | 709.3 µs   | 672.0 µs    | −5.3%  |
| removes a tag from 1,000 tags    | 1,139.5 µs | 1,151.8 µs  | +1.1%  |
| removes a row from 1,000 rows    | 1,485.4 µs | 1,502.5 µs  | +1.2%  |
| writes a field 4 levels deep     | 11.17 µs   | 11.31 µs    | +1.3%  |
| selects a row in 1,000 rows      | 5.06 µs    | 5.17 µs     | +2.1%  |
| swaps 2 of 1,000 rows            | 915.2 µs   | 938.8 µs    | +2.6%  |
| appends a row to 1,000 rows      | 911.0 µs   | 938.9 µs    | +3.1%  |
| replaces all 1,000 rows          | 2,880.9 µs | 3,010.5 µs  | +4.5%  |
| creates 1,000 rows               | 2,434.2 µs | 2,606.4 µs  | +7.1%  |

**Where the cost is.** A read is faster because the cache no longer keeps an entry with a version next to each projection, and has no version to compare. With CI's flags, a write that changes a list is a little slower, because the list's delegate checks each of its rows once and the cache drops one projection per level. Creating and replacing rows are 5 to 9% slower with those flags, depending on the run, because a delegate is made when its container enters the tree. With the optimizer on, all of those writes are within about 1% of `main` or faster.

**What depends on the run.** Two things do. The first is the read benchmark, which depends on what the process ran before it. When a process runs only that benchmark, this branch reads 12% faster than `main` with the optimizer on, not 20%: 17.8 µs against 20.3 µs. `main` reads slower after the other benchmarks, and this branch doesn't. With CI's flags the gain is 31 to 32% either way. The second is the write benchmarks. Between runs, their change against `main` moved by up to 5 percentage points for the same pair of builds, so read a difference of that size as none. Replacing all rows with CI's flags is the widest case: the build from 2026-12-29 was 9.4% slower than `main` in that day's run, and 4.4% and 5.9% slower in the two passes a day later.

**The queue.** I timed this code next to the build from 2026-12-29, where the publisher held the set of changed fields itself. No benchmark is more than 1% slower with the queue, in either mode. The row selection with CI's flags is the one I can't read. In every build its processes land anywhere between 4.4 µs and about 10 µs, and in the pass where they agreed, all three builds had the same median of 4.6 µs. Pooled over both passes, its median is 4.7 µs before the queue and 5.2 µs with it. I read that as noise, because the fastest process takes 4.46 µs in both builds.

**After the later changes.** The tables above were measured before three later changes of 2026-12-30: the rule for a change moved into `Store`, `ChangePublisher` was removed, and a delegate is attached in one static step. I timed only the first of them, in one run on a busier machine. Reads didn't move: 17.4 µs against 22.4 µs on `main` with the optimizer on, and 66 µs against 97 µs with CI's flags. Against the build before it, every other benchmark stayed within 3% in both modes, which is less than the same pair of builds moves between runs. The other two changes aren't timed. Neither adds work to a read or to the report of a change: the first takes one function call out of every flush, and the second puts the making of each delegate behind one more call.

ADR-46 came after all of these. I timed it in a short run of 7 processes per build, against the build right before it, with the optimizer on. Selecting a row got about 20% faster, from 1.7 µs to 1.4 µs, because the store no longer builds a record of getters for every change. The other benchmarks moved between 5% faster and 3% slower, which is what two builds move between runs. An edit in 1,000 rows with one reader that encodes the changed field took 2% less time.

**After the changes of 2026-12-31.** The first three aren't timed. `Store.encode` no longer builds a second map. The sync engine reads the schema once more for every batch it receives. The store drops projections through its projector, which adds one function call per container level to the report of a change. None of them adds work to a read.

The fourth change is timed. The delegate goes through a container's children in one loop, where it had a loop for each kind and a private method for the child. The loop copies a list before it goes through it. I ran the three benchmarks it affects most, which create rows, append a row and remove a tag, with 8 processes per build with the optimizer on and 5 with CI's flags. All of them stayed within 3% of the build before it, which is what two builds move between runs.

The fifth change, checking only whether a child has a delegate, isn't timed. The report of a register's change ends with two type checks, where it had one comparison. A list that changes does less for each row it already has: one check, where it had four. The sixth isn't timed either. It moves the first pass over the children from the constructor to `attach`, and the pass itself is the same. The seventh, which drops the case for the root map from the store's rule, isn't timed either. It takes one comparison out of the report of a change. The eighth, `UniqueQueue` in place of `NotificationQueue`, isn't timed. A commit makes one call less, because the store tells the `Observable` directly.

**Checks.** After the merge of `main`, the whole suite passes (823 tests), and so do the 34 browser tests, the type check, the linter, the formatter and the spell check. The convergence evaluation passes with 1,000 runs. A randomized check ran random edits and merges on two stores built from this code. In 22,316 reads the long-lived store returned what a brand-new store returns for the same state. All 10,170 field changes reached `onChange`, and 36,394 unchanged fields kept their reference. A second randomized check connected clients to a server store through sync engines, over slow links that reject batches and drop. After 10,026 edits in 400 runs, every client held the same state as the server.

**Memory.** For rows of `{ title, done }`, a store held 868 bytes per row before the first read at the time of the tables above, up from 822 (+6%). After the first read it held 997, up from 991 (+1%). The queue changed neither number. Since the rule moved into `Store`, a delegate holds one reference less, and a store holds 860 bytes per row before the first read (+5%). With the optimizer on, this build holds about 8 KB more after the first read than the build from 2026-12-29, whatever the number of rows. That's compiled code, not the store's data: with the compilers off, the two builds differ by 136 bytes. A store's memory doesn't grow with the number of changes either, in this build or on `main`.

### Measurements from the spike

These numbers describe the first version, which kept each projection on its container's delegate. [Measurements](#measurements) has the numbers of the code as it stands.

I built this design as a throwaway spike to measure it. All numbers come from that code, on one machine.

Three details changed after the benchmark runs. The class was called `Watcher`, the store replaced its set on every commit, and the set was filled through a callback. I ran the checks again after those changes, and a comparison of the smallest writes showed no slowdown.

A fourth change came on 2026-12-28: the set moved into a class of its own, `ChangePublisher`. I ran the checks again, and timed single-row and bulk writes against the version before it, with the optimizer on and with CI's flags. Every case stayed within 1%, apart from the row selection. Its write takes about 5 µs and moved by a few percent in both directions, as much as between two builds of the same code.

**Checks.** After the tests were adapted, the whole suite passes (877 tests), and so do the type check, the linter and the formatter. The convergence evaluation passes with 1,000 runs. A randomized check ran random edits and merges on two stores. In 29,616 reads the long-lived store returned what a brand-new store returns for the same state. All 13,671 field changes reached `onChange`, and 48,142 unchanged fields kept their reference. Three deliberately broken builds fail that check.

**`pnpm bench` locally.** Median of 30 runs on each side, with the two versions taking turns. Each benchmark is a write and the read that follows.

| Benchmark                        | Today      | New        | Change |
| -------------------------------- | ---------- | ---------- | ------ |
| reads 1,000 rows after a change  | 19.55 µs   | 13.17 µs   | −32.7% |
| selects a row in 1,000 rows      | 2.16 µs    | 1.88 µs    | −13.0% |
| updates every 10th of 1,000 rows | 100.3 µs   | 91.4 µs    | −8.9%  |
| creates 1,000 rows               | 928.6 µs   | 887.4 µs   | −4.4%  |
| replaces all 1,000 rows          | 1,110.8 µs | 1,062.1 µs | −4.4%  |
| finds a row by id in 1,000 rows  | 249.0 µs   | 239.4 µs   | −3.8%  |
| swaps 2 of 1,000 rows            | 363.3 µs   | 362.7 µs   | −0.2%  |
| removes a row from 1,000 rows    | 640.2 µs   | 640.4 µs   | 0.0%   |
| appends a row to 1,000 rows      | 359.5 µs   | 360.4 µs   | +0.2%  |
| removes a tag from 1,000 tags    | 516.3 µs   | 534.4 µs   | +3.5%  |
| writes a field 4 levels deep     | 4.71 µs    | 5.06 µs    | +7.5%  |

The seven entity benchmarks moved by less than 1%.

**The two slower cases.** Neither is slower when it runs alone: the deep write then has an equal write and a 14% faster read, and the tag removal takes the same time as today. They get slower only when they run right after the row benchmarks in the same process, and neither is slower in CI mode below. With a long warm-up the deep write is back to a faster read. The tag case keeps a read that's about 1 µs slower per 1,000 tags, next to a write of 480 µs. I didn't find the exact cause. It looks like a choice the optimizing compiler makes differently after it has seen the row code.

**In CI mode.** CodSpeed's simulation mode runs Node with `--no-opt --always-sparkplug --no-maglev`. I ran the store benchmarks locally with those flags, 16 runs on each side. CodSpeed counts simulated instructions and I measured time, so read this as the direction and rough size of what the PR's report will show.

| Benchmark                        | Today      | New        | Change |
| -------------------------------- | ---------- | ---------- | ------ |
| reads 1,000 rows after a change  | 99.0 µs    | 73.3 µs    | −26.0% |
| updates every 10th of 1,000 rows | 357.2 µs   | 323.7 µs   | −9.4%  |
| selects a row in 1,000 rows      | 5.00 µs    | 4.75 µs    | −5.0%  |
| finds a row by id in 1,000 rows  | 786.8 µs   | 761.8 µs   | −3.2%  |
| writes a field 4 levels deep     | 12.67 µs   | 12.42 µs   | −2.0%  |
| removes a tag from 1,000 tags    | 1,237.7 µs | 1,225.9 µs | −1.0%  |
| removes a row from 1,000 rows    | 1,656.5 µs | 1,672.5 µs | +1.0%  |
| appends a row to 1,000 rows      | 991.7 µs   | 1,004.7 µs | +1.3%  |
| swaps 2 of 1,000 rows            | 990.4 µs   | 1,003.9 µs | +1.4%  |
| replaces all 1,000 rows          | 2,942.4 µs | 3,093.1 µs | +5.1%  |
| creates 1,000 rows               | 2,531.3 µs | 2,678.6 µs | +5.8%  |

**Where the cost is.** A delegate is made when its container enters the tree, not on the first read. So creating rows costs more on the write and less on the read. With the optimizer on, creating 1,000 rows is 5% slower to write and 35% faster to read. With it off, the write is about 10% slower and the read 16% faster. A list that changes also checks each of its rows once, which is the 1% on appends, removals and swaps in CI mode. Merges take the same time as today, and the read after a merge into 1,000 rows is about 50% faster.

**Memory.** For rows of `{ title, done }`, a store holds 867 bytes per row before the first read, up from 822 (+5%). After the first read it holds 965, down from 991 (−3%). A replica that never reads, such as a server, pays the 5%.

## Left to the builder

- The names of the private members.
- Whether `ProjectionCache` stays a class of its own or moves next to the delegate class.
- How the delegate tells a container from other entities. The spike uses `GMap.is` and `RGA.is`.
- The exact tests, within the list above.
- The ADR's number and wording, and the Changeset's wording. Use the `adr-authoring` and `changeset-authoring` skills.
- Update, 2026-12-27: the spike was kept. The ADR, the Changesets, the dependency cleanup and the test for the `mutate` inside a recipe were added to it.
- Update, 2026-12-28: `ChangePublisher` and the `observation/` folder were added after review.
- Update, 2026-12-29: `ProjectionCache` stays a class of its own in `projections/`. After review it keeps the projections itself, in a `WeakMap`.
- Update, 2026-12-30: after review, the changed fields are collected in a `NotificationQueue`, a general class added to `@goodstate/observable`. After another review, `Store` holds the rule for what a change means, and the delegates report to it. After a third one, `ChangePublisher` is gone, and `Store` encodes the changed fields and calls the listeners itself. After a fourth, a delegate is made and attached in one static step, and its constructor is private. After a fifth, the class is called `EntityDelegate`. After a sixth, listeners get the names of the changed fields (ADR-46).
- Update, 2026-12-31: after review, `Store.encode` looks the named roots up itself instead of encoding a filtered copy of the root map. After another review, the sync engine keeps the names of all roots in a constant of its constructor, not in a field. After a third, `Store` no longer holds the `ProjectionCache` and drops projections through its projector. After a fourth, a delegate checks only whether a child has a delegate. After a fifth, `attach` has a new delegate take on the children, not the constructor. After a sixth, the rule for what a change means has no case for the root map itself. After a seventh, `UniqueQueue` from `@goodstate/queue` replaces `NotificationQueue`, and the outbox uses `BatchQueue`.
