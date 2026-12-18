# Run log

## Entry template

Add one entry per evaluation run below this template, newest last, including failed and discarded runs. Keep each run's results folder. The commit and tag identify the protocol the run used. The development runs below ran against drafts of the protocol: their protocol versions and amendment numbers name those drafts, summarized under [Development history](protocol.md#development-history).

```markdown
## <YYYY-MM-DD> <short description>

- **Date:** <start and end time, ISO 8601>
- **Commit:** <hash>; clean tree: <yes|no>; tag: <tag or none>
- **Command:** `<exact command, with environment variables>`
- **Scenarios and profiles:** <ids, profiles, board sizes, trial counts if not the defaults>
- **Results folder:** `evaluation/results/<run id>/`
- **Pass/fail:** <pass> passed, <fail> failed, <error> errors; <missing> missing timing samples; <flagged> flagged timing batches
- **Unexpected events:** <failures, flaky or missing results, environment problems; "none" if none>
- **Changes before the next run:** <fixes, protocol changes, harness changes, and why; "none" if none>
```

## 2026-12-17 Scenario 14 clock skew, development run

- **Date:** 2026-12-17T01:06:46.168Z to 2026-12-17T01:08:14.939Z
- **Commit:** 60788ef4df95d9a57e469368c861347fdbaacc18; clean tree: no; tag: none
- **Protocol version:** 1
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm evaluate:skew --reporter=list,json` (from `evaluation/`)
- **Scenarios and profiles:** the guard test, then 14a, 14b, 14c and 14d with A's clock 120,000 ms and 3,600,000 ms off (fast, slow for 14c), unshaped. Each test is its own Playwright project, so each ran in a fresh worker process (worker indexes 0–8).
- **Results folder:** `evaluation/.dev-results/2026-12-17T01-06-46.168Z-60788ef/` (development run, not reportable)
- **Pass/fail:** 9 tests passed (guard and 8 cases), 0 failed, 0 errors; 8 skew records, each observed winner equal to the expected one; no timing samples
- **Fake clock:** method `page.clock.setSystemTime(Date.now() ± s)` on A's context before the app loads, without `install`. Guard (`fake-clock-guard.json` in the results folder): A's `Date.now()` was 119,985.5 ms ahead of the runner, and 119,981.5 ms about 3 s later; a 2,000 ms `setTimeout` fired after 2,001 ms; a 100 ms `setInterval` ticked 10 times in 1,050 ms; `requestAnimationFrame` fired; `performance.now()` advanced 2,013 ms while the runner's advanced 2,011 ms. Playwright replaces `setTimeout`, `setInterval`, `requestAnimationFrame` and `performance.now` with wrappers (their source isn't `[native code]`), but without `install` they run in real time, so only `Date` is shifted.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Scenario 14 guard gate check, discarded development run

- **Date:** 2026-12-17T01:11:57.281Z, under a minute
- **Commit:** 60788ef4df95d9a57e469368c861347fdbaacc18; clean tree: no; tag: none
- **Protocol version:** 1
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results EVALUATION_CLOCK_SKEW=true pnpm exec playwright test --project "14b, A's clock 120000 ms fast"` (from `evaluation/`), with the guard's interval assertion temporarily changed to fail
- **Scenarios and profiles:** the guard and 14b at 120,000 ms, unshaped
- **Results folder:** `evaluation/.dev-results/2026-12-17T01-11-57.281Z-60788ef/` (development run, not reportable)
- **Pass/fail:** 1 failed (the guard, deliberately), 1 did not run (14b); no records
- **Fake clock:** not applicable; the run checked that a failing guard keeps every case from running
- **Unexpected events:** none
- **Changes before the next run:** the deliberate failure was reverted

## 2026-12-17 Scenario 14 clock skew after fix round 1, development run

- **Date:** 2026-12-17T01:12:46.027Z to 2026-12-17T01:14:14.477Z
- **Commit:** 60788ef4df95d9a57e469368c861347fdbaacc18; clean tree: no; tag: none
- **Protocol version:** 1
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm evaluate:skew --reporter=list,json` (from `evaluation/`)
- **Scenarios and profiles:** as the previous scenario-14 run. The cases now depend on the guard project, and 14d records `lostEdits` and `confirmedWin`.
- **Results folder:** `evaluation/.dev-results/2026-12-17T01-12-46.027Z-60788ef/` (development run, not reportable)
- **Pass/fail:** 9 tests passed (guard and 8 cases), 0 failed, 0 errors; 8 skew records, each observed winner equal to the expected one; 14d at both skews: `lostEdits` 0, `confirmedWin` true
- **Fake clock:** method `page.clock.setSystemTime(Date.now() ± s)` before the app loads, without `install`. Guard: `Date.now()` 119,996 ms ahead, and 119,996.5 ms about 3 s later; a 2,000 ms `setTimeout` fired after 2,000 ms; 10 interval ticks; `requestAnimationFrame` fired; `performance.now()` advanced 2,009 ms against the runner's 2,007.6 ms.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Amendment 2 smoke run, development run

- **Date:** 2026-12-17T16:54:27.952Z to 2026-12-17T17:05:39.774Z
- **Commit:** 1588cf9b108872fc74c65f9df1527c32d7c0debf; clean tree: no; tag: none
- **Protocol version:** 3
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results EVALUATION_TRIALS=1 pnpm exec playwright test offline adverse export-import mixed-versions stalls` (from `evaluation/`, after `pnpm build:apps`)
- **Scenarios and profiles:** 2a, 10, 11a, 11b, 15a, 15b, 15c and 15e unshaped; 5a, 5b, 6, 7, 8 and 9 under all four profiles; 13 under `regular-3g` with 1 trial per stall length (5 s, 30 s)
- **Results folder:** `evaluation/.dev-results/2026-12-17T16-54-27.952Z-1588cf9/` (development run, not reportable)
- **Pass/fail:** 34 tests passed, 0 failed, 0 errors; every verdict passed, including the ones Amendment 2 moved (2a `movedOffline`, `acceptsFurtherEdit`; 8 `appLoaded`, `editRestored` under every profile; 10 `readableWithoutGoodstate`; 11b `dataAppears`; 15a `noExtraKeys`, `noErrors`); 2 stall records, none missing
- **Unexpected events:** none. Each stall trial recorded two new connections of kind `push` and no event-stream reconnects, as expected: A's push connection appears about 150 ms (one `regular-3g` one-way delay) after the stall ends, and B's about 350 ms later, when B pushes its merged state back. The summary counts them under "Pushes", apart from "Reconnects (event streams)". An earlier draft of this entry called them unexplained, because the stall record's field `reconnects` listed every new connection; the field is now named `connections`, and the reader maps the old name.
- **Changes before the next run:** none

## 2026-12-17 Amendment 2 scenario 14 smoke run, development run

- **Date:** 2026-12-17T17:05:40.338Z to 2026-12-17T17:06:53.559Z
- **Commit:** 1588cf9b108872fc74c65f9df1527c32d7c0debf; clean tree: no; tag: none
- **Protocol version:** 3
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results EVALUATION_CLOCK_SKEW=true pnpm exec playwright test` (from `evaluation/`)
- **Scenarios and profiles:** the guard test, then 14a, 14b and 14c at 120,000 ms and 3,600,000 ms, unshaped; 14d no longer runs
- **Results folder:** `evaluation/.dev-results/2026-12-17T17-05-40.338Z-1588cf9/` (development run, not reportable)
- **Pass/fail:** 7 tests passed (guard and 6 cases), 0 failed, 0 errors; 6 skew records, each observed winner equal to the expected one; 14a `over-cap` at both skews, 14b and 14c lost windows 108–165 ms
- **Fake clock:** method `page.clock.setSystemTime(Date.now() ± s)` before the app loads, without `install`, as in the earlier scenario-14 runs; the guard passed (`fake-clock-guard.json` in the results folder)
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Full evaluation, browser scenarios, development run

- **Date:** 2026-12-17T17:36:32.546Z to 2026-12-17T18:27:29.178Z
- **Commit:** 7aea3f71c11b073bca426039ece29841d29e563a; clean tree: no; tag: none
- **Protocol version:** 3
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm evaluate` (from `evaluation/`)
- **Scenarios and profiles:** every scenario except 14 and the harness checks, with default trial counts: 2a, 3, 10, 11a, 11b, 15a, 15b, 15c and 15e unshaped; 5a, 5b, 6, 7, 8 and 9 under all four profiles; 4 and 4a under all four profiles at 10 and 1,000 tickets (100 and 30 trials per direction); 4b warm, cold and online at 10 and 1,000 tickets (100 and 30 trials); 13 under `regular-3g`, 10 trials per stall length (5 s, 30 s); payload sizes at 10, 100, 1,000 and 10,000 tickets. Seeds 20261216 and 1899812674.
- **Results folder:** `evaluation/.dev-results/2026-12-17T17-36-32.546Z-7aea3f7/` (development run, not reportable)
- **Pass/fail:** 56 tests passed, 0 failed, 0 errors; 36 functional records, every verdict passed; 2,470 timing samples, 0 missing; 0 flagged timing batches; 20 stall records, none missing, 2 pushes and no event-stream reconnects per trial; 12 payload records
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Full evaluation, scenario 14 clock skew, development run

- **Date:** 2026-12-17T18:27:33.537Z to 2026-12-17T18:28:38.607Z
- **Commit:** 7aea3f71c11b073bca426039ece29841d29e563a; clean tree: no; tag: none
- **Protocol version:** 3
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm evaluate:skew` (from `evaluation/`, right after the browser scenarios)
- **Scenarios and profiles:** the guard test, then 14a, 14b and 14c at 120,000 ms and 3,600,000 ms, unshaped
- **Results folder:** `evaluation/.dev-results/2026-12-17T18-27-33.537Z-7aea3f7/` (development run, not reportable)
- **Pass/fail:** 7 tests passed (guard and 6 cases), 0 failed, 0 errors; 6 skew records, each observed winner equal to the expected one; 14a `over-cap` at both skews, 14b lost windows 193 and 205 ms, 14c 70 and 169 ms
- **Fake clock:** method `page.clock.setSystemTime(Date.now() ± s)` before the app loads, without `install`. Guard: `Date.now()` 119,996 ms ahead, and 119,996.5 ms later; a 2,000 ms `setTimeout` fired after 2,000 ms; 10 interval ticks; `requestAnimationFrame` fired; `performance.now()` advanced 2,010 ms against the runner's 2,008.6 ms.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Full evaluation, scenario 16 convergence, development run

- **Date:** 2026-12-17T18:28:39.118Z to 2026-12-17T18:35:46.634Z
- **Commit:** 7aea3f71c11b073bca426039ece29841d29e563a; clean tree: no; tag: none
- **Protocol version:** 3
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm evaluate:convergence`, then `pnpm summarize .dev-results/2026-12-17T18-28-39.118Z-7aea3f7` (from `evaluation/`)
- **Scenarios and profiles:** the five scenario 16 properties, 10,000 runs each, up to 50 operations, 3–5 replicas; seed 1103774341
- **Results folder:** `evaluation/.dev-results/2026-12-17T18-28-39.118Z-7aea3f7/` (development run, not reportable)
- **Pass/fail:** 6 Vitest tests passed, 0 failed; 5 property records, all pass. Applicable runs: replicas converge 10,000; concurrent edits to different fields survive 3,992; greatest timestamp wins on the same field 3,473; deleted tickets stay deleted 5,406; each ticket appears once in order 10,000.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Amendment 3 scenario 11c smoke runs, development run

- **Date:** two runs, started 2026-12-17T19:21:54.774Z (about 11 s) and 2026-12-17T19:22:09.699Z (about 27 s)
- **Commit:** 7aea3f71c11b073bca426039ece29841d29e563a; clean tree: no; tag: none
- **Protocol version:** 4
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm exec playwright test scenarios/export-import.spec.ts -g 11c`, then `EVALUATION_RESULTS_ROOT=.dev-results pnpm exec playwright test scenarios/export-import.spec.ts` (from `evaluation/`, after `pnpm build:apps`)
- **Scenarios and profiles:** 11c alone, then 10, 11a, 11b and 11c; unshaped
- **Results folder:** `evaluation/.dev-results/2026-12-17T19-21-54.774Z-7aea3f7/` and `evaluation/.dev-results/2026-12-17T19-22-09.699Z-7aea3f7/` (development runs, not reportable)
- **Pass/fail:** 1 and 4 tests passed, 0 failed, 0 errors; 5 functional records, every verdict passed. In 11c the decoded export held `Fix the sign-in error` (`backlog`, `medium`), and after the import A, B and the server held the board `Evaluation` with no tickets.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-17 Amendment 4 rendered-card checks, scenarios 2a, 3 and 8, development run

- **Date:** 2026-12-17T19:23:18.023Z to 2026-12-17T19:24:35.426Z
- **Commit:** 7aea3f71c11b073bca426039ece29841d29e563a; clean tree: no; tag: none
- **Protocol version:** 5
- **Command:** `EVALUATION_RESULTS_ROOT=.dev-results pnpm exec playwright test --grep "2a edits offline|3 keeps status|8 reopens offline"` (from `evaluation/`, on the builds from the 11c smoke runs, since the app didn't change)
- **Scenarios and profiles:** 2a unshaped; 3 and 8 under all four profiles
- **Results folder:** `evaluation/.dev-results/2026-12-17T19-23-18.023Z-7aea3f7/` (development run, not reportable)
- **Pass/fail:** 9 tests passed, 0 failed, 0 errors; 9 functional records, every verdict passed. Each session showed exactly one card of the ticket, in the column and with the priority its store held: _In progress_ and _High_ in 2a after the edit and after reopening, and in 3 on A and B; _Done_ in 8 on A after the restart and on A and B after reconnecting.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-18 Amendment 5 harness checks, development run

- **Date:** 2026-12-18T13:18:19.045Z to 2026-12-18T13:18:42.963Z
- **Commit:** 7aea3f71c11b073bca426039ece29841d29e563a; clean tree: no; tag: none
- **Protocol version:** 6
- **Command:** `pnpm check:harness` (from `evaluation/`)
- **Scenarios and profiles:** fixture and harness checks only. No new application timings. [Development history](protocol.md#development-history) records the change to the analysis of the December 17 development runs and the effect on the preliminary rating.
- **Results folder:** `evaluation/.dev-results/2026-12-18T13-18-19.045Z-7aea3f7/` (development run, not reportable)
- **Pass/fail:** 8 passed, 0 failed
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-18 Full evaluation, browser scenarios

- **Date:** 2026-12-18T20:41:11.349Z to 2026-12-18T21:32:13.482Z
- **Commit:** e139e8080f353314e3aea888bc15b0736b6a3a40; clean tree: yes; tag: none
- **Command:** `pnpm evaluate` (from `evaluation/`)
- **Scenarios and profiles:** every scenario except 14, with default trial counts: 2a, 3, 10, 11a, 11b, 11c, 15a, 15b, 15c and 15e unshaped; 5a, 5b, 6, 7, 8 and 9 under all four profiles; 4 and 4a under all four profiles at 10 and 1,000 tickets (100 and 30 trials per direction); 4b warm, cold and online at 10 and 1,000 tickets (100 and 30 trials); 13 under `regular-3g`, 10 trials per stall length (5 s, 30 s); payload sizes at 10, 100, 1,000 and 10,000 tickets. Seeds 20261216 and 1259592426.
- **Results folder:** `evaluation/results/2026-12-18T20-41-11.349Z-e139e80/` (not reportable: no release tag)
- **Pass/fail:** 57 passed, 0 failed, 0 errors; 37 functional records, every verdict passed; 2,470 timing samples, 0 missing; 0 flagged timing batches; 20 stall records, none missing, 2 pushes and no event-stream reconnects per trial; 12 payload records
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-18 Full evaluation, scenario 14 clock skew

- **Date:** 2026-12-18T21:32:18.022Z to 2026-12-18T21:33:24.098Z
- **Commit:** e139e8080f353314e3aea888bc15b0736b6a3a40; clean tree: yes; tag: none
- **Command:** `pnpm evaluate:skew` (from `evaluation/`, right after the browser scenarios)
- **Scenarios and profiles:** the guard test, then 14a, 14b and 14c at 120,000 ms and 3,600,000 ms, unshaped
- **Results folder:** `evaluation/results/2026-12-18T21-32-18.022Z-e139e80/` (not reportable: no release tag)
- **Pass/fail:** 7 passed (guard and 6 cases), 0 failed, 0 errors; 6 skew records, each observed winner equal to the expected one; 14a `over-cap` at both skews, 14b lost windows 208 and 103 ms, 14c 184 and 169 ms. Guard: `Date.now()` 119,996 ms ahead, and 119,995.5 ms later; a 2,000 ms `setTimeout` fired after 2,002 ms; 10 interval ticks; `requestAnimationFrame` fired; `performance.now()` advanced 2,012 ms against the runner's 2,009.8 ms.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-18 Full evaluation, scenario 16 convergence

- **Date:** 2026-12-18T21:33:24.647Z to 2026-12-18T21:40:42.721Z
- **Commit:** e139e8080f353314e3aea888bc15b0736b6a3a40; clean tree: yes; tag: none
- **Command:** `pnpm evaluate:convergence`, then `pnpm summarize results/2026-12-18T21-33-24.647Z-e139e80` (from `evaluation/`)
- **Scenarios and profiles:** the five scenario 16 properties, 10,000 runs each, up to 50 operations, 3–5 replicas; seed 4128102090
- **Results folder:** `evaluation/results/2026-12-18T21-33-24.647Z-e139e80/` (not reportable: no release tag)
- **Pass/fail:** 6 Vitest tests passed, 0 failed; 5 property records, all pass. Applicable runs: replicas converge 10,000; concurrent edits to different fields survive 4,034; greatest timestamp wins on the same field 3,500; deleted tickets stay deleted 5,324; each ticket appears once in order 10,000.
- **Unexpected events:** none
- **Changes before the next run:** a run no longer needs a release tag to be cited, only a clean working tree on `main`. `run.json` now records the checked-out branch, and the summary flags a run whose branch isn't `main`, including runs recorded before the branch was.

## 2026-12-18 Full evaluation, browser scenarios, run 2

- **Date:** 2026-12-18T22:07:29.996Z to 2026-12-18T22:58:48.360Z
- **Commit:** a45c311da49b9095caee233369eb134a7b2936b8; branch: main; clean tree: yes; tag: none
- **Command:** `pnpm evaluate` (from `evaluation/`)
- **Scenarios and profiles:** every scenario except 14, with default trial counts: 2a, 3, 10, 11a, 11b, 11c, 15a, 15b, 15c and 15e unshaped; 5a, 5b, 6, 7, 8 and 9 under all four profiles; 4 and 4a under all four profiles at 10 and 1,000 tickets (100 and 30 trials per direction); 4b warm, cold and online at 10 and 1,000 tickets (100 and 30 trials); 13 under `regular-3g`, 10 trials per stall length (5 s, 30 s); payload sizes at 10, 100, 1,000 and 10,000 tickets. Seeds 20261216 and 3187309708.
- **Results folder:** `evaluation/results/2026-12-18T22-07-29.996Z-a45c311/`
- **Pass/fail:** 57 passed, 0 failed, 0 errors; 37 functional records, every verdict passed; 2,470 timing samples, 0 missing; 0 flagged timing batches; 20 stall records, none missing, 2 pushes and no event-stream reconnects per trial; 12 payload records
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-18 Full evaluation, scenario 14 clock skew, run 2

- **Date:** 2026-12-18T22:58:52.836Z to 2026-12-18T22:59:59.382Z
- **Commit:** a45c311da49b9095caee233369eb134a7b2936b8; branch: main; clean tree: yes; tag: none
- **Command:** `pnpm evaluate:skew` (from `evaluation/`, right after the browser scenarios)
- **Scenarios and profiles:** the guard test, then 14a, 14b and 14c at 120,000 ms and 3,600,000 ms, unshaped
- **Results folder:** `evaluation/results/2026-12-18T22-58-52.836Z-a45c311/`
- **Pass/fail:** 7 passed (guard and 6 cases), 0 failed, 0 errors; 6 skew records, each observed winner equal to the expected one; 14a `over-cap` at both skews, 14b lost windows 200 and 201 ms, 14c 179 and 184 ms. Guard: `Date.now()` 119,997 ms ahead, and 119,996.5 ms later; a 2,000 ms `setTimeout` fired after 2,002 ms; 10 interval ticks; `requestAnimationFrame` fired; `performance.now()` advanced 2,010 ms against the runner's 2,009.2 ms.
- **Unexpected events:** none
- **Changes before the next run:** none

## 2026-12-18 Full evaluation, scenario 16 convergence, run 2

- **Date:** 2026-12-18T22:59:59.881Z to 2026-12-18T23:07:25.645Z
- **Commit:** a45c311da49b9095caee233369eb134a7b2936b8; branch: main; clean tree: yes; tag: none
- **Command:** `pnpm evaluate:convergence`, then `pnpm summarize results/2026-12-18T22-59-59.881Z-a45c311` (from `evaluation/`)
- **Scenarios and profiles:** the five scenario 16 properties, 10,000 runs each, up to 50 operations, 3–5 replicas; seed 2652552318
- **Results folder:** `evaluation/results/2026-12-18T22-59-59.881Z-a45c311/`
- **Pass/fail:** 6 Vitest tests passed, 0 failed; 5 property records, all pass. Applicable runs: replicas converge 10,000; concurrent edits to different fields survive 3,962; greatest timestamp wins on the same field 3,479; deleted tickets stay deleted 5,352; each ticket appears once in order 10,000.
- **Unexpected events:** none
- **Changes before the next run:** none
