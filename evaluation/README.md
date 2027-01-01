# Evaluation

Run the thesis experiments against production builds of the [kanban board](../examples/react) and check that store replicas converge.

Run all commands from `evaluation/` after installing workspace dependencies. Read the [protocol](protocol/protocol.md) and [run log](protocol/run-log.md) before changing the harness.

The [MCP server evals](mcp-server) are separate. They aren't thesis data and have their own README.

## Try a short run

Install Chromium once for Playwright.

```sh
pnpm exec playwright install chromium
```

Keep development runs in `.dev-results/`. Without `EVALUATION_RESULTS_ROOT`, the harness writes to `results/`, which is reserved for thesis runs.

```sh
EVALUATION_RESULTS_ROOT=.dev-results EVALUATION_TRIALS=3 pnpm evaluate timing
```

Open the new run's `summary.md`. To check convergence without a browser, run a small number of cases per property.

```sh
EVALUATION_RESULTS_ROOT=.dev-results EVALUATION_CONVERGENCE_RUNS=10 pnpm evaluate:convergence
```

## Collect thesis results

Only cite runs from a clean working tree on `main`. Use the default results directory and trial counts. The commit in `run.json` identifies the version of the protocol.

```sh
pnpm evaluate
pnpm evaluate:skew
pnpm evaluate:convergence
```

1. `evaluate` builds the board and runs all browser scenarios except 14.
2. `evaluate:skew` runs scenario 14 last among browser tests. Each case gets a fresh worker because it advances the runner's clock.
3. `evaluate:convergence` runs scenario 16 with fast-check and Vitest. Pass the resulting folder path to `pnpm summarize` to generate `summary.md`.

Log **every evaluation run**, including failed and discarded runs, in the [run log](protocol/run-log.md). Never delete a folder from `results/`. Commit the runs the thesis cites.

## Configure a run

`run.json` records the settings in `command`.

| Variable                      | Default                                                    | Controls                                      |
| ----------------------------- | ---------------------------------------------------------- | --------------------------------------------- |
| `EVALUATION_RESULTS_ROOT`     | `results`                                                  | Parent directory for runs                     |
| `EVALUATION_BOARD_SIZES`      | `10,1000`                                                  | Ticket counts for scenarios 4, 4a and 4b      |
| `EVALUATION_TRIALS`           | 100 below 1,000 tickets, 30 otherwise, 10 per stall length | Trials per direction, variant or stall length |
| `EVALUATION_SCENARIOS`        | All                                                        | Timing and stall scenario IDs, e.g. `4,4b`    |
| `EVALUATION_SEED`             | Derived from the run folder name                           | Profile order, seeded boards and fast-check   |
| `EVALUATION_CONVERGENCE_RUNS` | 10,000                                                     | Cases per convergence property                |

## Inspect a run

Each folder is named `<start time>-<short commit>`. Pass its path to `pnpm summarize` to rebuild the summary.

| File                        | Contents                                                                       |
| --------------------------- | ------------------------------------------------------------------------------ |
| `run.json`                  | Commit, branch, tag, clean flag, versions, build hashes, environment and seeds |
| `records.jsonl`             | One record per test case or timing sample                                      |
| `summary.md`                | Findings and flags for runs that cannot be cited                               |
| `report.json` and `traces/` | Playwright outcomes and traces of failed browser tests                         |

## Change the harness

- `pnpm test` runs unit tests. `pnpm ts:check` checks types.
- `pnpm build:apps` builds the current and [next](next-schema/index.ts) schemas into `.builds/current` and `.builds/next` for scenario 15.
- [Browser scenarios](scenarios) use [Playwright fixtures](playwright). Each device has its own Chromium context, IndexedDB and [network profile](harness/network/profiles.ts). Proxies forward to one [server](../examples/server). Tests read `globalThis.goodstate`.
- [Convergence properties](convergence) simulate replicas and a network. The [harness](harness) contains shared helpers, results and summaries.

Keep the [protocol](protocol/protocol.md) and [expectations](protocol/expectations.ts) aligned. Report unexpected outcomes without changing the app or expectations to pass. During timed intervals, run nothing in the measured page. Follow the [timing method](protocol/protocol.md#timing-method).

Report library bugs separately. Leave `packages/*` unchanged. Keep `example-react` independent of this package to avoid a workspace cycle.
