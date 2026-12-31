---
author: Petr Chalupa
date: 2026-12-27
---

# ADR-43: Make the store the delegate of every entity

## Context

[ADR-12](ADR-12-report-changes-to-a-single-delegate.md) gave every [`Entity`](../../packages/entities/src/entity.ts) one delegate. It also made each container, a [`GMap`](../../packages/entities/src/kinds/g-map.ts) or an [`RGA`](../../packages/entities/src/kinds/rga.ts), the delegate of its children. A change moved from child to parent until it reached the store, and `entityDidChange(entity, child)` told each level which child it came from.

[`Store.query`](../../packages/store/src/store.ts) returns frozen plain values, which we call projections. It keeps the projection of every part that didn't change, so that part keeps its reference between reads. To find out what changed, each entity counted its own changes in a `revision` field, and the store compared that number on every read. A container's counter had to move when anything under it changed, which was the second reason containers passed their children's changes on.

The counter and the passing on both existed for one reader, the store. A TODO next to `revision` already said the counter didn't belong on the entity. The read side paid for it too: on every read the store looked up each container in a [`WeakMap`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/WeakMap) and compared its counter, even when nothing had changed.

Three facts limit the options. `Store.onChange` reports changes per top-level field ([ADR-18](ADR-18-expose-store-and-sync-engines-through-listener-methods.md)), so the store has to learn which top-level field a change happened under, and nothing finer. The store never hands an entity out, and every write to its tree goes through `Store.mutate` or `Store.merge`. A change the store doesn't hear about becomes a stale read, or an edit that never syncs.

## Decision

We will let an entity report only its own change, and make the store the delegate of every entity in its tree.

In `@goodstate/entities`, `Entity` loses `revision` and `EntityDelegate.entityDidChange(entity)` loses its `child` argument. `GMap` and `RGA` stop implementing `EntityDelegate`. They don't pass their children's changes on, and they never assign or clear a child's `delegate`. A container still reports its own change whenever it takes in a new child, in its `current` setter and in `merge`. The store depends on that rule.

In `@goodstate/store`, every container gets an instance of a new class, [`EntityDelegate`](../../packages/store/src/observation/entity-delegate.ts), which implements the interface of the same name. The instance is the delegate of that container and of the registers directly in it. It knows its place in the tree: its container, the delegate of the container above it and the top-level field it sits under. When it hears a change, it reports the change to the store, together with itself. It then goes through the children of the entity that changed and gives a delegate to each one that has none. It reaches the store through a context object, as the [reconcilers](../../packages/store/src/reconciliation/reconciler.ts) already do.

`Store` decides what a reported change means. It does two things:

1. It has its projector drop the projection of that container and the ones above it, and stops at the first container that has none.
2. It adds the name of the top-level field to a queue. At the end of every commit it flushes the queue, and calls the `onChange` listeners once if there was any name in it.

[`ProjectionCache`](../../packages/store/src/projections/projection-cache.ts) keeps the projections itself, one per container, in a `WeakMap`. The projectors share one cache, and the store only tells its projector which containers changed.

The queue is a [`UniqueQueue`](../../packages/queue/src/unique-queue.ts), a general class we added to `@goodstate/queue`. It keeps each waiting item once and hands all of them over when flushed. The store passes the names on to the [`Observable`](../../packages/observable/src/observable.ts) behind `onChange`, which calls the listeners with them ([ADR-46](ADR-46-report-changed-roots-by-name.md)). Holding changes back until an operation ends isn't specific to the store, and we prefer general helpers for such work, as with the classes in `@goodstate/cache`.

Two known patterns are behind this. Holding changes back and merging repeats is what Apple's [`NotificationQueue`](https://developer.apple.com/documentation/foundation/notificationqueue) does in front of a notification center. Our queue only collects. The store decides when to flush it, because `Store.onChange` promises one call per change and the listeners have to run before `mutate` returns. The store itself is what Martin Fowler calls an [Event Aggregator](https://martinfowler.com/eaaDev/EventAggregator.html): every delegate in its tree reports to it, and every listener subscribes to it.

Other owners in the repository assign an object literal to a `delegate` slot. Here a class instance goes into the slot, because each delegate has to keep its place in the tree, and because a register then needs no object of its own. We named the class after that job: it's the delegate of the store's entities, so it's called `EntityDelegate`, like the interface it implements. Swift has no rule for naming the class that adopts a delegate protocol, and Apple's examples go both ways. `DiceGameTracker` in the [Swift book](https://docs.swift.org/swift-book/documentation/the-swift-programming-language/protocols/#Delegation) keeps the name of its own job, and `MyDelegate` in Apple's [article on delegates](https://developer.apple.com/documentation/swift/using-delegates-to-customize-object-behavior) is named as the delegate. Our class exists to be the delegate.

## Alternatives considered

**Keep the counter.** It works and needs no change. We rejected it because every entity keeps state that only the store reads, and every container keeps passing changes on for it.

**A parent link.** Each entity would point at its parent and mark the entities above it as changed. It's fast and small. We rejected it because an entity shouldn't know its parent.

**A path in the notification.** Each container would add itself to a path as the change travels up, and the store would clear its cache along that path. We built this one and it passed every test. The store had to find each level in a map on every write, so updating every 10th of 1,000 rows got about 5% slower. We rejected it because an entity shouldn't build or carry a path for a reader either.

**Let the store go by its own writes.** Entities would stay as ADR-12 describes them, minus `revision`. The reconcilers would tell the cache what they wrote. After a merge the store only knows the top-level field, so it would check that whole field again on the next read. This changes entities the least. We rejected it because the read after a merge into 1,000 rows went from 36 µs to 130 µs in a prototype. Local writes would also be right only if every reconciler reported, and the store would end up with two ways to mark a projection as stale.

**Keep each projection on its container's delegate.** The first version of this decision did that. `ProjectionCache` found the delegate through `entity.delegate`, so neither a read nor a write needed a lookup, and reading 1,000 rows after a change was about a third faster than before. We rejected it because the delegate then held the cache's state. A class that observes changes shouldn't also store what another class caches.

**Keep the projections in a generic keyed cache.** We built a `KeyedCache` class in `@goodstate/cache`, which kept one value per object until its owner invalidated it, and `ProjectionCache` used it. Caching then followed one pattern across the packages. We rejected it because a generic cache has to take any value. To tell a kept `undefined` from a missing value, it needed a type-guard helper, a limit on its values, or a wrapper object per value, and the wrapper made reads about 19% slower. `ProjectionCache` keeps only objects, so a plain `WeakMap` has no such case. It also read 1,000 rows about 8% faster.

**Let the delegate act on a change itself.** Each delegate would hold the cache and the queue, drop the projections above it and add its own field. An earlier version of this decision did that. We rejected it because the delegate then had two jobs, and its constructor took five arguments. What a change means is an important rule of the store, and there it was hidden in a small class.

**A `ChangeAggregator` class between the delegates and the store.** The delegates would get as small as they are now. We rejected it because the rule would still sit outside the store. A general version of the class wouldn't help, because it could only take the two steps above as functions from the store.

**A `ChangePublisher` class in the store package.** An earlier version of this decision had one. It collected the changed fields, turned them into encoded entries and called the listeners. The queue took over the first job, which left one loop and one call. We removed the class because everything else between a reported change and the listeners is in `Store`, so a reader had to open a second file for the last step. ADR-46 has since removed the loop too.

**One general class that collects the changed fields, keeps the listeners and calls them.** It would sit in `@goodstate/observable` and replace both the queue and the `Observable`. We rejected it because such a class can only hand listeners the items it collected, and at the time the store still encoded the fields between the queue and the listeners. ADR-46 removed that step, so the class would work now. We still keep the two apart, because `Observable` also serves events that nothing holds back, such as the errors of a sync engine.

**A queue that notifies.** An earlier version of this decision had one, `NotificationQueue` in `@goodstate/observable`. It was made with a function and called it with the items on every flush. We rejected it because the function ties a general queue to notifications. `UniqueQueue` only collects, so synchronous and asynchronous code can both use it, and a reader of `Store` sees what happens to the names.

**`BatchQueue` from `@goodstate/queue`.** The [outbox](../../packages/sync-engine/src/outbox.ts) of the sync engine uses it, so we tried it in the store too. We rejected it because it processes a batch only after the running synchronous code has ended, so `onChange` would become asynchronous. That breaks every listener that has to run inside `mutate` or `merge`. The [example server](../../examples/server/src/server.ts) has one: it knows which client pushed a change only while it merges that change.

## Consequences

An entity now knows nothing about where it sits. It has no counter, no parent and no path, and a container no longer touches its children's delegates.

The public contract of `@goodstate/entities` changes, so this ships as a major release. `Entity.revision` is gone, `entityDidChange` has one argument, and a delegate on a container hears only that container. Code that watched a whole tree through its root has to put a delegate on each entity it cares about. There's no public way to watch a whole tree without a store.

The store takes the delegate slot of every entity in its tree, so nothing else can observe them. The store also has to become the delegate of every child that enters the tree. That works only while containers report their own change when they adopt a child, and while the store's `EntityDelegate` knows how to list a container's children. A new container kind has to keep both true. It also works only while an entity enters the tree without a delegate and stays in the container it entered, because a child that already has a delegate is skipped. That holds today: the store makes or decodes every entity that enters, and it copies a row that moves to another list.

A delegate doesn't detach from an entity that leaves the tree. The store writes to such an entity in one case: a recipe calls `store.mutate` on the same store and removes a row that the outer recipe edited. `onChange` then fires twice instead of once, with the same state. We accepted that, because detaching would cost a pass over a list's rows on every list change, or a lookup on every write. The guard that ADR-12 asked for before detaching a child is no longer needed, because entities don't detach anything.

Reads got faster, and writes stayed about the same. On 2026-12-30 we timed the store benchmarks on one machine, with a build of each version in its own process. Reading 1,000 rows after a change took 17.6 µs, down from 22.1 µs. The other benchmarks stayed between 11% faster and 2% slower. A read still looks up every container once, but there's no counter to compare. A delegate is made when its container enters the tree, not on the first read, so creating rows moves cost from the first read to the write. [CodSpeed](https://codspeed.io/docs)'s simulation mode in CI turns V8's optimizing compilers off. With the same flags, creating or replacing 1,000 rows was 5 to 9% slower, depending on the run, and reading after a change 32% faster. A store holds about 5% more memory per row before its first read and 1% more after it.

`@goodstate/store` no longer depends on `@goodstate/cache`. The store was the only user of `VersionedCache`, which reloaded a value when a version number changed, so we removed that class from the package.

`@goodstate/queue` gains a public class, `UniqueQueue`, and the store is its only user so far. We timed the queue when it still called the listeners itself. Next to a build that kept the set of changed fields in the publisher, no benchmark was more than 1% slower. One small benchmark, selecting a row with CI's flags, varied too much between processes to compare.
