# evaluation

The harness that collects the data for the thesis Evaluation chapter. It runs [Playwright](https://playwright.dev) scenarios against production builds of the [`example-react`](../examples/react) Kanban board, and [fast-check](https://fast-check.dev) convergence properties against `@goodstate/store` in [Vitest](https://vitest.dev). It's a private workspace package and is never published.

The package also holds the [evals of the MCP server](mcp-server), which aren't thesis data and have their own README.

Read these before changing anything:

- [Evaluation design](../docs/superpowers/specs/2026-12-16-thesis-evaluation-design.md): what we evaluate and why.
- [Protocol](protocol/protocol.md): each scenario's steps, expected values and verdicts, the timing method and the statistics. It's edited in place on `main`, so the commit in a run's `run.json` identifies the version it used.
- [Run log](protocol/run-log.md): one entry per evaluation run, failed and discarded ones included.

## Running an evaluation

Run every command from `evaluation/`. The thesis cites only runs from a clean working tree on `main`, and `run.json` records the commit, the branch and whether the tree was clean.

> Before the first run, install Playwright's Chromium: `pnpm exec playwright install chromium`.

Scenario 14 changes the runner's clock, so it runs last and on its own:

```bash
pnpm evaluate
pnpm evaluate:skew
pnpm evaluate:convergence
pnpm summarize results/<convergence run folder>
```

Add a [run-log](protocol/run-log.md) entry for every run.

For development, write results to the git-ignored `.dev-results/` and lower the trial count:

```bash
EVALUATION_RESULTS_ROOT=.dev-results EVALUATION_TRIALS=3 pnpm evaluate timing
```

Set `EVALUATION_RESULTS_ROOT=.dev-results` on every development command, `pnpm evaluate:convergence` included. Without it, the run lands in `results/`, which is reserved for evaluation runs and their run-log entries.

## Scripts

- `pnpm evaluate`: builds the board and runs every Playwright scenario except 14.
- `pnpm evaluate:skew`: builds the board and runs scenario 14 alone, one Playwright process per case.
- `pnpm evaluate:convergence`: runs the scenario 16 convergence properties.
- `pnpm evaluate:mcp-server`: gives tasks to headless Claude Code through the MCP server and grades the results. It calls a model, so read [its README](mcp-server/README.md) first.
- `pnpm summarize <run folder>`: regenerates a run's `summary.md`.
- `pnpm build:apps`: builds the board with the current schema into `.builds/current` and with the [next schema](next-schema/index.ts) (scenario 15) into `.builds/next`.
- `pnpm test`: runs the harness unit tests.
- `pnpm ts:check`: type-checks the package.

These environment variables tune a run. The `command` in `run.json` records every one in effect.

| Variable                      | Default                                                        | Sets                                                    |
| ----------------------------- | -------------------------------------------------------------- | ------------------------------------------------------- |
| `EVALUATION_BOARD_SIZES`      | `10,1000`                                                      | Board sizes for timing scenarios 4, 4a and 4b           |
| `EVALUATION_TRIALS`           | 100 below 1,000 tickets, 30 from 1,000 up, 10 per stall length | Trials per direction, variant or stall length           |
| `EVALUATION_SCENARIOS`        | all                                                            | Timing and stall scenario ids to run, such as `4,4b`    |
| `EVALUATION_SEED`             | derived from the run folder name                               | Seed of the profile order, seeded boards and fast-check |
| `EVALUATION_RESULTS_ROOT`     | `results`                                                      | Folder for run folders                                  |
| `EVALUATION_CONVERGENCE_RUNS` | 10,000                                                         | Runs per convergence property                           |

## How it works

Each simulated device is its own Chromium context with its own IndexedDB. Its sync traffic goes through its own shaping proxy, which applies a [network profile](harness/network/profiles.ts) and can stall or drop the connection. All proxies forward to one sync server from [`example-server`](../examples/server), running inside the Playwright worker. The app exposes its store as `globalThis.goodstate`, so scenarios can read each device's state.

- [`scenarios/`](scenarios): one spec per scenario group.
- [`convergence/`](convergence): the scenario 16 replica model, simulated network and properties.
- [`playwright/`](playwright): fixtures, global setup and teardown, and the summary reporter.
- [`harness/`](harness): shared code with its unit tests, for results, summaries, network shaping, timing and scenario helpers.
- [`protocol/`](protocol): the protocol, its machine-readable [`expectations.ts`](protocol/expectations.ts) and the run log.

## Results

Each run writes one folder, `results/<start time>-<short commit>/`:

- `run.json`: commit, branch, tag, clean flag, versions, build hashes, environment and seeds.
- `records.jsonl`: one record per test case or timing sample.
- `report.json`: Playwright's test outcomes.
- `summary.md`: the readable summary, flagging runs that can't be cited.
- `traces/`: Playwright traces of failed tests.

Never delete a run folder from `results/`, and commit the ones the thesis cites.

## Rules for changes

- Expected values and verdict names live in the protocol and in [`expectations.ts`](protocol/expectations.ts), and a test checks that they agree. If an outcome differs from the protocol, record it and report it. Don't change the expectation or the app to make it pass.
- Nothing may run in a measured page during a timed interval. The protocol's Timing method lists what the harness does instead.
- Don't change `packages/*` from here. Report library bugs that a scenario or property finds.
- `example-react` must not depend on this package, because the workspace forbids cycles.
