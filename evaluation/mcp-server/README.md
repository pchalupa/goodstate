# MCP server evals

Evals for [`@goodstate/mcp-server`](../../packages/mcp-server). They give headless [Claude Code](https://code.claude.com/docs/en/overview) 18 tasks on the kanban board, with the server's three tools and nothing else, and count how many it gets right.

An agent learns everything about the server from its tool names, descriptions, input schemas, results and errors. Run the evals when you change any of those, and compare the pass rate with an earlier run. The [design](../../docs/notes/specs/2026-12-31-mcp-server-evals-design.md) lists every task and explains the choices.

These runs aren't thesis data. They don't follow the [protocol](../protocol/protocol.md) and don't go into the run log.

## Running

> Every run calls a model through your Claude sign-in and counts against its limits. Install Claude Code and sign in with `claude` before the first one.

Run the commands from `evaluation/`. Start with one task to see that everything works:

```bash
pnpm evaluate:mcp-server --model claude-haiku-5-5 --task open-high --runs 1
```

Then run them all. That's 108 runs: 18 tasks, two models, three times each.

```bash
pnpm evaluate:mcp-server
```

| Flag         | Default                               | Sets                                                                       |
| ------------ | ------------------------------------- | -------------------------------------------------------------------------- |
| `--model`    | `claude-opus-5-6`, `claude-haiku-5-5` | Model to test, by its full id. Repeat the flag for more                    |
| `--task`     | all                                   | Task to run, by its id in [`tasks.ts`](tasks.ts). Repeat the flag for more |
| `--runs`     | 3                                     | How often each model does each task                                        |
| `--parallel` | 4                                     | How many runs happen at the same time                                      |
| `--resume`   | none                                  | Run folder to finish. Its tasks, models and runs replace the flags above   |

A usage limit or a lost connection ends a run in an error, which doesn't count as a failure. Repeat those runs with the folder the command printed at the start:

```bash
pnpm evaluate:mcp-server --resume mcp-server/results/<run folder>
```

## Results

Every start writes one folder, `results/<start time>-<short commit>/`:

- `summary.md`: the pass rate and a table for each model, then every run that failed and why.
- `records.jsonl`: one line per run, written as soon as the run is over.
- `run.json`: the commit, the Claude Code version, the models, the tasks and the number of runs.
- `tools.json`: the tools as the server listed them, because you'll often try a description before you commit it.
- `transcripts/`: everything Claude Code printed, and the board each run left behind. Git ignores this folder.

A full run has 54 runs per model. Two pass rates that are less than about 14 points apart may differ by chance, so run more before you trust a small difference.

## How it works

Each run is one `claude -p` process in an empty folder. It gets the request word for word, our three tools and no built-in ones, so it can't read the repository. User settings, `CLAUDE.md` files and other MCP servers stay out.

Claude Code starts [`server.ts`](server.ts), which serves the task's board and saves it to a file after every change. In three tasks the server also plays someone else: another replica's edit arrives right before the agent's first patch, so every index the agent has read is off by one.

[`grade.ts`](grade.ts) then compares the saved board and the agent's final answer with what the task expects. The board has to have the requested change and nothing else. It doesn't matter how the agent got there, so tool calls, refused calls and guarded patches are shown but not graded.

## Adding a task

1. Add it to [`tasks.ts`](tasks.ts). Word the request the way a person would, and make sure only one outcome is right.
2. Add a reference solution to [`solutions.ts`](solutions.ts), which solves the task with real tool calls.
3. Run `pnpm test`. It checks that the solution passes and that doing nothing fails, without calling a model.

## Limits

- One client. Another one can show the same tools to its model in another way.
- One schema and 18 tasks written by hand, not requests from real use.
- The grade reads the answer the agent hands in at the end, not what it writes before that. Read a few transcripts now and then.
- Claude Code tells the agent the email address of your account. No task needs it.
- The cost is Claude Code's own estimate.
