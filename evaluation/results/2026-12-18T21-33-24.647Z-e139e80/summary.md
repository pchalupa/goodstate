> **Not a reportable run:** no release tag

# Evaluation run 2026-12-18T21-33-24.647Z-e139e80

## Environment

| Field | Value |
| --- | --- |
| Run | 2026-12-18T21-33-24.647Z-e139e80 |
| Started | 2026-12-18T21:33:24.647Z |
| Ended | 2026-12-18T21:40:42.721Z |
| Commit | e139e8080f353314e3aea888bc15b0736b6a3a40 |
| Tag | none |
| Clean tree | true |
| Command | vitest run --project convergence |
| Packages | @goodstate/backup@13.1.0, @goodstate/broadcast-connector@13.1.0, @goodstate/build-config@0.0.0, @goodstate/cache@13.1.0, @goodstate/durable-object-connector@13.1.0, @goodstate/entities@13.1.0, @goodstate/guards@13.1.0, @goodstate/id@13.1.0, @goodstate/indexdb-connector@13.1.0, @goodstate/local-storage-connector@13.1.0, @goodstate/observable@13.1.0, @goodstate/react@13.1.0, @goodstate/react-devtools@13.1.0, @goodstate/redis-connector@13.1.0, @goodstate/schema@13.1.0, @goodstate/sse-connector@13.1.0, @goodstate/store@13.1.0, @goodstate/sync-engine@13.1.0, @goodstate/test-config@0.0.0, @goodstate/time@13.1.0, @goodstate/typescript-config@1.0.1 |
| Sources | workspace |
| Lockfile SHA-256 | 754aa4c87a77cc740fac9665967f6c4e5532dfc19048b0cf2e4bc879c6ac35ca |
| Served builds SHA-256 | none served |
| Chromium | not used |
| Playwright | not used |
| Node | v26.11.1 |
| OS | darwin 27.2.0 arm64 |
| CPU | Apple M5 Max |
| Profiles |  |
| Seeds | 4128102090 |

## Functional results

No functional records.

## Timings

No timing records.

## Stalls

No stall records.

## Payload sizes

No payload records.

## Clock skew

No skew records.

## Property tests

| Property | Runs | Max operations | Replicas | Applicable | Result |
| --- | --- | --- | --- | --- | --- |
| replicas converge | 10000 | 50 | 3–5 | applicable in 10000 of 10000 runs | pass |
| concurrent edits to different fields survive | 10000 | 50 | 3–5 | applicable in 4034 of 10000 runs | pass |
| greatest timestamp wins on the same field | 10000 | 50 | 3–5 | applicable in 3500 of 10000 runs | pass |
| deleted tickets stay deleted | 10000 | 50 | 3–5 | applicable in 5324 of 10000 runs | pass |
| each ticket appears once in order | 10000 | 50 | 3–5 | applicable in 10000 of 10000 runs | pass |
