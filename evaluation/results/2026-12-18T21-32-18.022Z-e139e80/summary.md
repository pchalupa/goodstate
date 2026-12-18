> **Not a reportable run:** no release tag

# Evaluation run 2026-12-18T21-32-18.022Z-e139e80

## Environment

| Field | Value |
| --- | --- |
| Run | 2026-12-18T21-32-18.022Z-e139e80 |
| Started | 2026-12-18T21:32:18.022Z |
| Ended | 2026-12-18T21:33:24.098Z |
| Commit | e139e8080f353314e3aea888bc15b0736b6a3a40 |
| Tag | none |
| Clean tree | true |
| Command | EVALUATION_CLOCK_SKEW=true playwright test |
| Packages | @goodstate/backup@13.1.0, @goodstate/broadcast-connector@13.1.0, @goodstate/build-config@0.0.0, @goodstate/cache@13.1.0, @goodstate/durable-object-connector@13.1.0, @goodstate/entities@13.1.0, @goodstate/guards@13.1.0, @goodstate/id@13.1.0, @goodstate/indexdb-connector@13.1.0, @goodstate/local-storage-connector@13.1.0, @goodstate/observable@13.1.0, @goodstate/react@13.1.0, @goodstate/react-devtools@13.1.0, @goodstate/redis-connector@13.1.0, @goodstate/schema@13.1.0, @goodstate/sse-connector@13.1.0, @goodstate/store@13.1.0, @goodstate/sync-engine@13.1.0, @goodstate/test-config@0.0.0, @goodstate/time@13.1.0, @goodstate/typescript-config@1.0.1 |
| Sources | workspace |
| Lockfile SHA-256 | 754aa4c87a77cc740fac9665967f6c4e5532dfc19048b0cf2e4bc879c6ac35ca |
| Served builds SHA-256 | 717fbc68bc8688ecab92dc61f4348679874a06cfd3b7bd87877ba558d21c6261 |
| Chromium | 159.0.8154.6 |
| Playwright | 1.65.1 |
| Node | v26.11.1 |
| OS | darwin 27.2.0 arm64 |
| CPU | Apple M5 Max |
| Profiles | loopback, dense-4g, slow-4g, regular-3g |
| Seeds |  |

## Test outcomes

7 of 7 tests passed; 0 failed, were skipped or flaky.

## Functional results

No functional records.

## Timings

No timing records.

## Stalls

No stall records.

## Payload sizes

No payload records.

## Clock skew

| Scenario | Profile | Trial | Skew ms | Expected winner | Observed winner | Lost window ms | Cap ms |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 14a | unshaped | 0 | 120000 | A | A | over-cap | 15000 |
| 14b | unshaped | 0 | 120000 | B | B | 208 | 15000 |
| 14c | unshaped | 0 | -120000 | A | A | 184 | 15000 |
| 14a | unshaped | 0 | 3600000 | A | A | over-cap | 15000 |
| 14b | unshaped | 0 | 3600000 | B | B | 103 | 15000 |
| 14c | unshaped | 0 | -3600000 | A | A | 169 | 15000 |

## Property tests

No property records.
