# MCP server evals

Check how well AI agents use [`@goodstate/mcp-server`](../../packages/mcp-server). Headless [Claude Code](https://code.claude.com/docs/en/overview) gets [18 tasks](tasks.ts) on the kanban board and only the server's three tools.

An agent learns everything from the tools' names, descriptions, input schemas, results and errors. Run the evals when you change any of these and compare the pass rate with an earlier run. They aren't thesis data, so leave them out of the [run log](../protocol/run-log.md).

## Try one task

**Every run calls a model through your Claude sign-in and counts against its limits.** Install Claude Code and sign in with `claude` first. Run all commands from `evaluation/`.

```sh
pnpm evaluate:mcp-server --model claude-haiku-5-5 --task open-high --runs 1
```

The command prints its results folder first and a summary at the end.

## Run all tasks

This gives every task to two models, three times each. The 108 runs take about four minutes and cost about 2.20 USD by Claude Code's own estimate.

```sh
pnpm evaluate:mcp-server
```

| Flag         | Default                               | Controls                                                             |
| ------------ | ------------------------------------- | -------------------------------------------------------------------- |
| `--model`    | `claude-opus-5-6`, `claude-haiku-5-5` | Model to test, by its full ID. Repeat the flag for more              |
| `--task`     | All                                   | Task to run, by its ID. Repeat the flag for more                     |
| `--runs`     | 3                                     | How often each model does each task                                  |
| `--parallel` | 4                                     | Runs at the same time                                                |
| `--resume`   | None                                  | Run folder to finish, which also sets the models, tasks and `--runs` |

A usage limit or a lost connection ends a run in an error, which doesn't count as a failure. Repeat those runs in the same folder.

```sh
pnpm evaluate:mcp-server --resume mcp-server/results/<run folder>
```

## Read the results

Each start writes a folder to [`results/`](results), named `<start time>-<short commit>`.

| File            | Contents                                                             |
| --------------- | -------------------------------------------------------------------- |
| `summary.md`    | Pass rate and averages for each model, then every failed run and why |
| `records.jsonl` | One record per run                                                   |
| `run.json`      | Commit, Claude Code version, models, tasks and number of runs        |
| `tools.json`    | The tools as the agents saw them                                     |
| `transcripts/`  | Claude Code's output and the final board of each run, ignored by Git |

Small differences can be chance. If a model passed all 54 of its runs before, 49 can still be chance, but 48 is most likely a real drop.

## How a run is graded

1. Claude Code starts in an empty folder without its built-in tools, your settings or `CLAUDE.md` files, so the agent can't read the repository.
2. [The server](server.ts) saves the task's board after every change. In three tasks, another replica edits the board right before the agent's first patch, so every index the agent has read is off by one.
3. [The grader](grade.ts) compares the board and the agent's answer with what the task expects. The board must have the requested change and nothing else. Tool calls are counted but not graded.

## Add a task

1. Add it to [`tasks.ts`](tasks.ts). Word the request as a person would and allow only one right outcome.
2. Add a reference solution to [`solutions.ts`](solutions.ts).
3. Run `pnpm test`. Without calling a model, it checks that the solution passes and that doing nothing fails.

## Limits

- The evals cover one client, one schema and hand-written tasks. Other clients can show the same tools differently.
- The grader skips what the agent writes before its final answer. Read a few transcripts now and then.
- Claude Code tells the agent your account's email address. No task needs it.
