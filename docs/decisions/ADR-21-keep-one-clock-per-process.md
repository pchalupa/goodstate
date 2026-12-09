---
author: Petr Chalupa
date: 2026-12-06
---

# ADR-21: Keep one clock per process

Amends [ADR-09](ADR-09-stamp-times-with-a-replica-identity.md).

## Context

[`GlobalTime`](../../packages/time/src/global-time.ts) holds one hybrid logical clock and one replica identity per loaded module. Every `Store` in a process stamps its writes from it. [`Time.receive`](../../packages/time/src/global-time.ts) already moves that clock forward whenever an `LWWRegister` or `RGA` entry is decoded, so merging a newer remote timestamp keeps later local writes ahead of it.

A server process will now host any number of `Store` instances, the same as a browser can. It may run in a long-lived process or in a serverless invocation that starts and stops often. ADR-09 says a host adopts a stored identity with `Time.setReplicaId`, but the code no longer has that method, so every start mints a new UUID.

The clock has two more known limits. It accepts a remote timestamp from any point in the future, so a device with a wrong clock drags every replica forward for good. When more than 1,048,575 stamps fall into one millisecond, `Time.now()` throws `CounterOverflowError`. The [Hybrid Logical Clocks](../notes/research/hybrid-logical-clocks.md) note covers both.

## Decision

We will keep one clock and one replica identity per JavaScript realm, shared by every `Store` in it. In hybrid logical clock terms, the process is the node. Two Stores in one process can't mint equal timestamps, because they share one counter that only goes up.

We will mint a fresh identity on every start and won't persist or adopt one. Loading persisted state runs through decode, so the clock catches up with stored timestamps before the first local write. That holds as long as the app waits for loading to finish.

We won't bound clock drift, and counter overflow keeps throwing.

## Alternatives considered

**A clock per `Store`, injected.** Each `Store` would own its clock and identity and hand it to entities while a commit runs. We rejected it because entities call `Time.now()` directly, so every entity kind would need the clock passed through. It adds no correctness, because the shared counter already keeps timestamps unique.

**Persist the identity and adopt it on start.** This is what ADR-09 describes. We rejected it because serverless instances come and go and can share one storage. Two instances adopting the same stored identity could mint equal timestamps, while a fresh identity needs no coordination.

**Reject or report timestamps too far in the future.** Rejecting would let replicas that accept an entry and replicas that refuse it diverge for good. Reporting adds an error channel the `Store` doesn't have. We left drift out of scope for now.

**Roll overflow into the next millisecond.** Writes would never fail, but overflow is practically unreachable, and we didn't want to touch the clock in this effort.

## Consequences

The clock needs no code change for server replicas. A test that puts several Stores in one process can't simulate clock skew between them, because they share the clock.

A process that both loads persisted state and makes local writes, such as a Node peer that watches files, has to await its persistence engine's `ready()` before writing. Otherwise a write can lose to an older stored one.

Clock poisoning by a device with a wrong clock stays a known limitation. ADR-09's guidance to adopt a stored identity no longer applies.
