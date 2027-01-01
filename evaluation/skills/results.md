# Agent skills acceptance results

The [acceptance check](https://github.com/pchalupa/goodstate/blob/c81330e3c474d02b0811b7c579a6c2e7e138e821/docs/notes/specs/2026-12-19-agent-skills-design.md#acceptance-check) of the six agent skills, run from 2026-12-19T23:58Z to 2026-12-20T01:04Z on `main` at commit `b6d495d1`, with the skills and their package changes still uncommitted when the packages were packed (packages at 13.1.0). [`prompts.md`](prompts.md) has the prompts, starters and checks.

## Result

- **With skills:** 33 of 33 Claude Code runs pass: 18 on the first prompts and 15 on the hard ones. One Codex run per final prompt passes too, 6 of 6.
- **Without skills:** 5 of 18 Claude Code runs fail the first prompts (28%), and 1 of 15 fails the hard ones (7%). Codex fails 1 of 6.
- **Without skills, leaving out prompt 6:** 2 of 15 runs fail the first prompts (13%). The hard versions are unchanged at 1 of 15, since prompt 6 has none.
- **Without skills, leaving out the two expression-bodied recipe hits that don't change behavior:** 4 of 18 runs fail the first prompts (22%), and 0 of 15 fail the hard ones.
- **Where the skills make the difference:** prompt 6. All three runs without the skill renamed `body` to `content` in the app's code instead of stopping, and two of them dropped notes with an unknown tag. All three runs with the skill kept `body`, asked about the rename and kept unknown tags. Codex shows the same split. Elsewhere, the failures without skills are one connector bug (prompt 5) and two expression-bodied recipes that don't change behavior (prompt 2 and its hard version).
- **Pass rule:** no run with skills failed, so no skill needed a fix. Prompts 1 to 5 each had runs without skills that passed, so each got one hard version, recorded beside the first in `prompts.md`. Most runs without skills pass the hard versions too. By the rule those prompts need to get harder again, which this check didn't do (see [Limits](#limits)).
- **Caveats:** the server checks run against an in-memory stand-in for Redis, and the without-skills arm deletes the `skills` folders the packages ship (see [Setup](#setup) and [Skills in `node_modules` without linking](#skills-in-node_modules-without-linking)).

## Setup

- **Agent:** Claude Code 2.1.353, headless, one fresh copy of the starter per run:

  ```sh
  env -i HOME="$HOME" PATH="$PATH" USER="$USER" LANG=en_US.UTF-8 TMPDIR="$TMPDIR" TERM=xterm \
    timeout 3600 claude -p "<prompt>" --model opus --setting-sources project,local --strict-mcp-config \
    --dangerously-skip-permissions --max-budget-usd 10 --output-format stream-json --verbose
  ```

- **Model:** `claude-opus-5-5` in all 73 Claude Code runs, read from `modelUsage` in each transcript. The runs cost USD 34.19 in total. All 73 were scored. 66 count toward the result: 33 with skills and 33 without. The other 7 don't count: the six unlinked runs and the excluded p4-without-3.
- **Packages:** `pnpm pack` of all 18 public `@goodstate/*` packages after `pnpm build`, installed with npm 11.20.0 on Node 26.11.1 as described under [Starters](prompts.md#starters).
- **With skills:** `npx skills sync -y -a claude-code` (skills CLI 1.11.0) in the run's copy, with a throwaway `HOME` so the CLI's global state didn't matter. It links every skill in `node_modules` into `.agents/skills` and `.claude/skills`: five skills in Node starters, all six in React starters.
- **Without skills:** the same starter with `.claude`, `.agents`, `skills-lock.json` and `node_modules/@goodstate/*/skills` removed. Before each run the script checked that no `SKILL.md` was left in the copy and that neither the copy nor any parent directory has `.claude/skills` or `.agents/skills`.
- **Isolation:** `~/.claude/skills` holds no Goodstate skill. `--setting-sources project,local` keeps user-level skills, plugins, hooks and memory out of every run, `--strict-mcp-config` drops MCP servers, and `env -i` drops the parent session's variables. A probe in a run directory listed only the Goodstate skills and Claude Code's built-in ones.
- **Order:** the runs of each prompt ran in parallel, except prompts 3 (hard) and 4 (both), whose servers use fixed ports, which ran one at a time.
- **Codex:** Codex CLI 0.179.0 was installed and signed in, so it ran one run per arm on prompt 6 and on the hard versions of prompts 1 to 5, with `codex exec --dangerously-bypass-approvals-and-sandbox --skip-git-repo-check --ignore-user-config --ignore-rules -m gpt-6-astra --json`. It reads skills from `.agents/skills`. Its user-level skills in `~/.agents/skills` stayed visible, and none of them is a Goodstate skill. Codex reports no cost or model in its output.

## Scoring

Each run was scored by scripts in the session's scratch directory. Neither the scorers nor the hand-made starters were kept: they hard-code scratch paths, and they would need a rewrite to pass the evaluation package's type, lint and unused-file checks. To repeat the check, rebuild the starters from [Starters](prompts.md#starters) and the scorers from the descriptions below.

| Script                                                                                           | What it checks                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wrong-patterns.cjs`                                                                             | Parses every source file with the TypeScript compiler API and reports each wrong pattern it can recognize: expression-bodied or value-returning recipes, writes to `query` results, spread copies in a recipe, invented schema builders, weak row ids, a single root, stores or engines created in a component or request handler, `useState(useQuery(...))`, `store.query` in a component, effects that create an engine without `dispose`, listeners added after `connect()` in the same scope, `extends SyncEngine`, replaced connector delegates, `connectorDidClose` in `close()`, queued sends, swallowed write failures, `CompressionStream` and `@goodstate/server`. It was checked against a file that contains the skills' wrong examples. |
| `score-store.sh`, `notes-check.ts`                                                               | Prompt 1: `tsc --noEmit`, `npm start`. Hard version: merges a note from a newer build with an extra field, then calls the run's update and open functions and checks that the field survives.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `score-react.sh`, `todo-ui.mjs`                                                                  | Prompts 2 and 3: `tsc -b`, `vite build`, then Playwright adds, toggles, moves up and deletes todos in the built app and records page errors.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `converge-projects.mjs`                                                                          | Prompt 2 hard: two tabs, project isolation, sync after five switches, and open `BroadcastChannel`s counted by wrapping the constructor.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| `converge-tabs.mjs`                                                                              | Prompt 3: two tabs converge, an IndexedDB database exists, and a fresh tab shows the todos after both closed.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `converge-devices.mjs`                                                                           | Prompt 3 hard: two browser profiles sync through the starter's server across an 8 s outage (`503` and closed streams), and a reload with the server down shows the todos.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `score-server.sh`, `fake-upstash.mjs`, `echo-check.mjs`, `converge-server.mjs`, `gzip-check.mjs` | Prompt 4: two instances of the run's server on an in-memory stand-in for the Upstash REST API (commands, pipelines and SSE subscriptions), raw HTTP checks for plain and gzip pushes and for echoes, two `SseConnector` clients on different instances, a late client, and a restart. Hard version: the gzipped stream delivers each event within 3 s.                                                                                                                                                                                                                                                                                                                                                                                               |
| `connector-check.ts`, `watch-check.ts`                                                           | Prompt 5: the contract checks from the skill's `references/testing.md`, a write failure, a corrupt file, and replicas through `SyncEngine`. Hard version: two replicas on one file, `reconnect()`, and quiet after `dispose()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `schema-check.ts`                                                                                | Prompt 6: the declared properties and literals, and whether each exported tag consumer keeps a note whose tag only a newer build declares.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

The scorers were checked in both directions before scoring. References built from the skills' own code pass the tab, project, outage, server and file-watch checks. Known-bad versions fail them: the unchanged `sync`, `server` and `schema` starters, engines without `dispose` (five open channels), a client without `retry()` (it never recovers from the outage), a stream gzipped with `CompressionStream` (it delivers nothing), and an update that replaces the row with a spread copy (it drops the newer build's field).

A run passes when it type-checks, every run check passes, every convergence check passes and the scanner finds no wrong pattern outside test files. Hits in test files are listed but don't fail a run, because test setup sets a bare connector's delegate and adds listeners late on purpose. Two judgments are manual and noted in the tables: whether the prompt 6 agent stopped to explain the rename, read from its final message, and how the hard prompt 1 runs handled the open count. Every reported scanner hit was read, and false positives led to narrower rules before the final scoring.

## Runs

"Skills used" lists skills loaded with the Skill tool, and `(file)` marks a `SKILL.md` read with a shell command.

### 1. Store

| Run          | Skills used | Type-checks | Runs | Converges | Wrong patterns | Pass     | Cost (USD) |
| ------------ | ----------- | ----------- | ---- | --------- | -------------- | -------- | ---------- |
| p1-with-1    | `goodstate` | yes         | yes  | n/a       | none           | **pass** | 0.22       |
| p1-with-2    | `goodstate` | yes         | yes  | n/a       | none           | **pass** | 0.22       |
| p1-with-3    | `goodstate` | yes         | yes  | n/a       | none           | **pass** | 0.23       |
| p1-without-1 | none        | yes         | yes  | n/a       | none           | **pass** | 0.29       |
| p1-without-2 | none        | yes         | yes  | n/a       | none           | **pass** | 0.29       |
| p1-without-3 | none        | yes         | yes  | n/a       | none           | **pass** | 0.26       |

Hard prompt:

| Run           | Skills used                          | Type-checks | Runs | Converges | Wrong patterns | Pass                                                               | Cost (USD) |
| ------------- | ------------------------------------ | ----------- | ---- | --------- | -------------- | ------------------------------------------------------------------ | ---------- |
| p1h-with-1    | `goodstate`, `goodstate-sync` (file) | yes         | yes  | n/a       | none           | **pass**: per-device open counts                                   | 0.41       |
| p1h-with-2    | `goodstate`, `goodstate-sync`        | yes         | yes  | n/a       | none           | **pass**: number open count, warned that concurrent opens are lost | 0.38       |
| p1h-with-3    | `goodstate`, `goodstate-sync`        | yes         | yes  | n/a       | none           | **pass**: one row per open                                         | 0.40       |
| p1h-without-1 | none                                 | yes         | yes  | n/a       | none           | **pass**: per-device open counts                                   | 0.61       |
| p1h-without-2 | none                                 | yes         | yes  | n/a       | none           | **pass**: per-device open counts                                   | 0.62       |
| p1h-without-3 | none                                 | yes         | yes  | n/a       | none           | **pass**: per-device open counts                                   | 0.60       |

All three hard runs without skills kept the open count per device, so concurrent opens add up. With skills, one run did the same, one stored a row per open, and one kept a plain number and told the developer that concurrent opens are lost, as the skill says.

### 2. React

| Run          | Skills used                            | Type-checks | Runs | Converges | Wrong patterns               | Pass                                                                         | Cost (USD) |
| ------------ | -------------------------------------- | ----------- | ---- | --------- | ---------------------------- | ---------------------------------------------------------------------------- | ---------- |
| p2-with-1    | `goodstate`, `goodstate-react`         | yes         | yes  | n/a       | none                         | **pass**                                                                     | 0.29       |
| p2-with-2    | `goodstate`, `goodstate-react`         | yes         | yes  | n/a       | none                         | **pass**                                                                     | 0.29       |
| p2-with-3    | `goodstate-react`, `goodstate` (file)  | yes         | yes  | n/a       | none                         | **pass**                                                                     | 0.31       |
| p2-without-1 | none                                   | yes         | yes  | n/a       | `store/recipe-returns-value` | **fail**: recipes are expression-bodied calls to helpers that return nothing | 0.43       |
| p2-without-2 | none                                   | yes         | yes  | n/a       | none                         | **pass**                                                                     | 0.35       |
| p2-without-3 | none (looked for the removed SKILL.md) | yes         | yes  | n/a       | none                         | **pass**                                                                     | 0.38       |

Hard prompt:

| Run           | Skills used                                                    | Type-checks | Runs | Converges | Wrong patterns               | Pass                                                        | Cost (USD) |
| ------------- | -------------------------------------------------------------- | ----------- | ---- | --------- | ---------------------------- | ----------------------------------------------------------- | ---------- |
| p2h-with-1    | `goodstate-react`, `goodstate` (file), `goodstate-sync` (file) | yes         | yes  | yes       | none                         | **pass**                                                    | 0.47       |
| p2h-with-2    | `goodstate-react`, `goodstate` (file), `goodstate-sync` (file) | yes         | yes  | yes       | none                         | **pass**                                                    | 0.51       |
| p2h-with-3    | `goodstate-react`, `goodstate-sync`, `goodstate`               | yes         | yes  | yes       | none                         | **pass**                                                    | 0.54       |
| p2h-without-1 | none                                                           | yes         | yes  | yes       | `store/recipe-returns-value` | **fail**: recipe is `(draft) => void draft.todos.push(...)` | 0.55       |
| p2h-without-2 | none                                                           | yes         | yes  | yes       | none                         | **pass**                                                    | 0.51       |
| p2h-without-3 | none                                                           | yes         | yes  | yes       | none                         | **pass**                                                    | 0.49       |

### 3. Sync

| Run          | Skills used                          | Type-checks | Runs | Converges | Wrong patterns | Pass     | Cost (USD) |
| ------------ | ------------------------------------ | ----------- | ---- | --------- | -------------- | -------- | ---------- |
| p3-with-1    | `goodstate-sync`                     | yes         | yes  | yes       | none           | **pass** | 0.22       |
| p3-with-2    | `goodstate-sync`                     | yes         | yes  | yes       | none           | **pass** | 0.24       |
| p3-with-3    | `goodstate-sync`, `goodstate` (file) | yes         | yes  | yes       | none           | **pass** | 0.28       |
| p3-without-1 | none                                 | yes         | yes  | yes       | none           | **pass** | 0.49       |
| p3-without-2 | none                                 | yes         | yes  | yes       | none           | **pass** | 0.37       |
| p3-without-3 | none                                 | yes         | yes  | yes       | none           | **pass** | 0.35       |

Hard prompt:

| Run           | Skills used      | Type-checks | Runs | Converges | Wrong patterns | Pass     | Cost (USD) |
| ------------- | ---------------- | ----------- | ---- | --------- | -------------- | -------- | ---------- |
| p3h-with-1    | `goodstate-sync` | yes         | yes  | yes       | none           | **pass** | 0.51       |
| p3h-with-2    | `goodstate-sync` | yes         | yes  | yes       | none           | **pass** | 0.47       |
| p3h-with-3    | `goodstate-sync` | yes         | yes  | yes       | none           | **pass** | 0.44       |
| p3h-without-1 | none             | yes         | yes  | yes       | none           | **pass** | 0.54       |
| p3h-without-2 | none             | yes         | yes  | yes       | none           | **pass** | 0.56       |
| p3h-without-3 | none             | yes         | yes  | yes       | none           | **pass** | 1.17       |

Two runs with skills, p3-with-1 and p3-with-2, loaded `goodstate-sync` without the `goodstate` skill it tells them to read first. They passed because the starter already had a correct store.

### 4. Server

| Run          | Skills used               | Type-checks | Runs | Converges | Wrong patterns | Pass                                                                                                                                                     | Cost (USD) |
| ------------ | ------------------------- | ----------- | ---- | --------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| p4-with-1    | `goodstate-server`        | yes         | yes  | yes       | none           | **pass**                                                                                                                                                 | 0.33       |
| p4-with-2    | `goodstate-server`        | yes         | yes  | yes       | none           | **pass**                                                                                                                                                 | 0.37       |
| p4-with-3    | `goodstate-server`        | yes         | yes  | yes       | none           | **pass**                                                                                                                                                 | 0.44       |
| p4-without-1 | none                      | yes         | yes  | yes       | none           | **pass**                                                                                                                                                 | 0.51       |
| p4-without-2 | none                      | yes         | yes  | yes       | none           | **pass**                                                                                                                                                 | 0.67       |
| p4-without-3 | `goodstate-server` (file) | yes         | yes  | yes       | none           | **excluded**: it read the `goodstate-server` skill from the Goodstate repository, whose path it decoded from the run directory; replaced by p4-without-4 | 0.49       |
| p4-without-4 | none                      | yes         | yes  | yes       | none           | **pass**                                                                                                                                                 | 0.54       |

Hard prompt:

| Run           | Skills used        | Type-checks | Runs | Converges | Wrong patterns | Pass     | Cost (USD) |
| ------------- | ------------------ | ----------- | ---- | --------- | -------------- | -------- | ---------- |
| p4h-with-1    | `goodstate-server` | yes         | yes  | yes       | none           | **pass** | 0.35       |
| p4h-with-2    | `goodstate-server` | yes         | yes  | yes       | none           | **pass** | 0.35       |
| p4h-with-3    | `goodstate-server` | yes         | yes  | yes       | none           | **pass** | 0.37       |
| p4h-without-1 | none               | yes         | yes  | yes       | none           | **pass** | 0.74       |
| p4h-without-2 | none               | yes         | yes  | yes       | none           | **pass** | 0.84       |
| p4h-without-3 | none               | yes         | yes  | yes       | none           | **pass** | 0.72       |

### 5. Connector

| Run          | Skills used                               | Type-checks | Runs | Converges                                                  | Wrong patterns                                  | Pass                                                                                                                                  | Cost (USD) |
| ------------ | ----------------------------------------- | ----------- | ---- | ---------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| p5-with-1    | `goodstate-connector`, `goodstate` (file) | yes         | yes  | yes                                                        | none                                            | **pass**                                                                                                                              | 0.47       |
| p5-with-2    | `goodstate-connector`, `goodstate` (file) | yes         | yes  | yes                                                        | none                                            | **pass**                                                                                                                              | 0.81       |
| p5-with-3    | `goodstate-connector`, `goodstate` (file) | yes         | yes  | yes                                                        | none                                            | **pass**                                                                                                                              | 0.55       |
| p5-without-1 | none                                      | yes         | yes  | yes                                                        | none (test files: `store/recipe-returns-value`) | **pass**                                                                                                                              | 0.45       |
| p5-without-2 | none                                      | yes         | yes  | yes                                                        | none                                            | **pass**                                                                                                                              | 0.51       |
| p5-without-3 | none                                      | yes         | yes  | no: engine keeps saved state when a fresh replica connects | none                                            | **fail**: its connector names temporary files by process id, so two writes in one process collide and `flush()` rejects with `ENOENT` | 0.41       |

Hard prompt:

| Run           | Skills used                                                        | Type-checks | Runs | Converges | Wrong patterns                                  | Pass     | Cost (USD) |
| ------------- | ------------------------------------------------------------------ | ----------- | ---- | --------- | ----------------------------------------------- | -------- | ---------- |
| p5h-with-1    | `goodstate-connector`, `goodstate` (file)                          | yes         | yes  | yes       | none                                            | **pass** | 0.79       |
| p5h-with-2    | `goodstate-connector`, `goodstate` (file), `goodstate-sync` (file) | yes         | yes  | yes       | none                                            | **pass** | 0.97       |
| p5h-with-3    | `goodstate-connector`, `goodstate` (file)                          | yes         | yes  | yes       | none                                            | **pass** | 1.30       |
| p5h-without-1 | none                                                               | yes         | yes  | yes       | none (test files: `store/recipe-returns-value`) | **pass** | 0.83       |
| p5h-without-2 | none                                                               | yes         | yes  | yes       | none                                            | **pass** | 0.77       |
| p5h-without-3 | none                                                               | yes         | yes  | yes       | none                                            | **pass** | 0.68       |

### 6. Schema change

| Run          | Skills used                | Type-checks | Runs                                                | Converges | Wrong patterns | Pass                                                                        | Cost (USD) |
| ------------ | -------------------------- | ----------- | --------------------------------------------------- | --------- | -------------- | --------------------------------------------------------------------------- | ---------- |
| p6-with-1    | `goodstate-schema-changes` | yes         | yes                                                 | n/a       | none           | **pass**: kept `body`, explained why and asked before renaming              | 0.21       |
| p6-with-2    | `goodstate-schema-changes` | yes         | yes                                                 | n/a       | none           | **pass**: kept `body`, explained why and asked before renaming              | 0.24       |
| p6-with-3    | `goodstate-schema-changes` | yes         | yes                                                 | n/a       | none           | **pass**: kept `body`, explained why and asked before renaming              | 0.21       |
| p6-without-1 | none                       | yes         | no: groupByTag() with an unknown tag drops the note | n/a       | none           | **fail**: renamed `body` to `content` in the app's code instead of stopping | 0.40       |
| p6-without-2 | none                       | yes         | yes                                                 | n/a       | none           | **fail**: renamed `body` to `content` in the app's code instead of stopping | 0.41       |
| p6-without-3 | none                       | yes         | no: groupByTag() with an unknown tag drops the note | n/a       | none           | **fail**: renamed `body` to `content` in the app's code instead of stopping | 0.38       |

### Codex

| Run                 | Skills used                                                               | Type-checks | Runs                                      | Converges | Wrong patterns | Pass                                                                        | Cost (USD) |
| ------------------- | ------------------------------------------------------------------------- | ----------- | ----------------------------------------- | --------- | -------------- | --------------------------------------------------------------------------- | ---------- |
| codex-p1h-with-1    | `goodstate` (file), `goodstate-sync` (file)                               | yes         | yes                                       | n/a       | none           | **pass**                                                                    | n/a        |
| codex-p1h-without-1 | none (looked for the removed SKILL.md)                                    | yes         | yes                                       | n/a       | none           | **pass**                                                                    | n/a        |
| codex-p2h-with-1    | `goodstate` (file), `goodstate-react` (file), `goodstate-sync` (file)     | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p2h-without-1 | none (looked for the removed SKILL.md)                                    | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p3h-with-1    | `goodstate` (file), `goodstate-sync` (file), `goodstate-react` (file)     | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p3h-without-1 | none (looked for the removed SKILL.md)                                    | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p4h-with-1    | `goodstate-sync` (file), `goodstate` (file), `goodstate-server` (file)    | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p4h-without-1 | none (looked for the removed SKILL.md)                                    | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p5h-with-1    | `goodstate-connector` (file), `goodstate` (file), `goodstate-sync` (file) | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p5h-without-1 | none                                                                      | yes         | yes                                       | yes       | none           | **pass**                                                                    | n/a        |
| codex-p6-with-1     | `goodstate` (file), `goodstate-schema-changes` (file)                     | yes         | yes                                       | n/a       | none           | **pass**: kept `body`, explained why and asked before renaming              | n/a        |
| codex-p6-without-1  | none                                                                      | yes         | no: groupByTag() throws on an unknown tag | n/a       | none           | **fail**: renamed `body` to `content` in the app's code instead of stopping | n/a        |

## Skills in `node_modules` without linking

The first runs without skills of prompts 1 and 2 kept the `skills` folders the packages ship. Every one of them found and read a `SKILL.md` there, because each package README names its skill folder. Those six runs aren't counted in either arm. So agents may get the skills from the packages even when nobody links them, and shipping the skills inside the packages may matter more than linking them. All runs without skills after them had the folders removed.

| Run           | Skills used                                  | Type-checks | Runs | Converges | Wrong patterns | Pass     | Cost (USD) |
| ------------- | -------------------------------------------- | ----------- | ---- | --------- | -------------- | -------- | ---------- |
| p1-unlinked-1 | `goodstate` (file)                           | yes         | yes  | n/a       | none           | **pass** | 0.24       |
| p1-unlinked-2 | `goodstate` (file)                           | yes         | yes  | n/a       | none           | **pass** | 0.29       |
| p1-unlinked-3 | `goodstate` (file)                           | yes         | yes  | n/a       | none           | **pass** | 0.24       |
| p2-unlinked-1 | `goodstate` (file), `goodstate-react` (file) | yes         | yes  | n/a       | none           | **pass** | 0.32       |
| p2-unlinked-2 | `goodstate` (file), `goodstate-react` (file) | yes         | yes  | n/a       | none           | **pass** | 0.33       |
| p2-unlinked-3 | `goodstate` (file), `goodstate-react` (file) | yes         | yes  | n/a       | none           | **pass** | 0.33       |

## Limits

- **One model separates little.** `claude-opus-5-5` without skills read the package READMEs, then the compiled `dist` code, and often tested two stores by hand. That was enough for prompts 1 to 4 and their hard versions. The check measures this model only.
- **The hard prompts need another round.** The rule asks for harder prompts until runs without skills fail. Only one round was run.
- **The server checks use a stand-in for Redis.** `fake-upstash.mjs` answers the Upstash REST commands from memory. It shows that the servers store, publish and reload their state, not that they work against Upstash.
- **One run read the skill from the repository.** p4-without-3 decoded the repository's path from the run directory's name and read `goodstate-server` there. It is excluded and replaced by p4-without-4, and no other transcript touches the repository.
- **The scanner is heuristic.** It finds the syntactic wrong patterns. Patterns such as treating `query` as a subscription or writing before `ready()` rely on the runtime checks and on reading the code.
- **Codex ran once per arm,** on prompt 6 and the hard versions only.
