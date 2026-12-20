# Agent skills for Goodstate

## Intent

Goodstate is too new to appear in any model's training data. A coding agent asked to use it guesses from the libraries it knows: it treats the store like Redux or Zustand, writes state outside `mutate`, expects a deleted map key to stay deleted, or looks for a server package that doesn't exist. Agent skills give that agent the library's real mental model and working patterns, so a developer who asks their agent to "add offline sync with Goodstate" gets correct code on the first try. The purpose is adoption.

The reader is a coding agent (Claude Code, Cursor, Codex and others) working in an app that installs `@goodstate/*` packages. Contributors to this repository are not the audience.

## Goals

An agent with the skills loaded can do these six jobs correctly:

1. Set up a schema and a store.
2. Read and write state, in plain TypeScript and through the React hooks.
3. Connect persistence and sync (IndexedDB, localStorage, broadcast channel, server-sent events).
4. Add the two sync routes to an existing backend, optionally persisted with Redis or a Durable Object.
5. Write a custom connector.
6. Change the schema of an app that has shipped, and export and restore backups.

"Correctly" means the code type-checks in strict TypeScript, replicas converge, and none of the wrong patterns the skills list appear. The `AGENTS.md` style rules (no casts, no `any`, `if` over ternaries) bind the skills' own code samples, not the code the agent writes in the developer's app.

## Non-goals

- Moving an existing app over from another state library. It may come later as its own skill.
- Helping an agent choose Goodstate before it is installed (`llms.txt` on the docs site, for example).
- Skills for contributors working on this repository.
- Teaching internals that apps never touch: `entities`, `time`, `guards`, `observable`, `cache`, `id`.
- The full with-and-without benchmark in `evaluation/`. It is a separate project that follows this one; this design only sets the acceptance check below.

## Anti-goals

- A skill that contradicts the code. A stale skill is worse than none, because the agent trusts it.
- Skills so long they crowd the agent's context. Each `SKILL.md` carries the mental model, the steps of its job, working code and the wrong patterns, and points to the package README for the full API.
- A second copy of the READMEs that drifts from them.

## Constraints

- Skills follow the Agent Skills format: a `SKILL.md` with `name` and `description` frontmatter, plus optional files beside it.
- Packages publish only `dist` today (`"files": ["dist"]`). Each package that carries a skill adds `skills` to `files`.
- Packages release together in one fixed Changesets group, so a skill always ships in the same version as the code it describes.
- pnpm links a dependency's skills into `.agents/skills` only when the app grants that package `skills: true` under `permissions` in `pnpm-workspace.yaml`, as this repository does for TanStack Router. npm and yarn do nothing, so skills must also install with `npx skills add pchalupa/goodstate`.
- `AGENTS.md` rules apply to every code sample: no type casts, no `any`, `if` over ternaries.
- The docs site has a single page (`website/src/content/docs/index.mdx`), so the package READMEs and the root README are the source of truth the skills draw from.

## Approaches

| Approach                                                                                                                                            | Trade-off                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. One skill per package, shipped inside it** (TanStack's way)                                                                                    | Versioned with the code, but a job such as "add offline sync" spans sync-engine, a connector and the server, so the agent has to load and combine three or four skills. Reaches only pnpm users who opt in. |
| **B. One root `skills/` folder organized by job**, installed with `npx skills add`                                                                  | Works with any package manager and agent, but skills are not pinned to the installed version and drift after API changes.                                                                                   |
| **C. Skills organized by job, each living in the package that owns the job**, shipped in the npm package and also installable with `npx skills add` | One skill per job, released with its code, reaches both kinds of user. Costs some release discipline: a skill changes in the same PR as the API it describes.                                               |

**Chosen: C.** It is the only option that keeps skills job-shaped and version-pinned at the same time.

## Design

### The skills

| Skill                      | Home package               | Jobs | Covers                                                                                                                                                                                                                                                                      |
| -------------------------- | -------------------------- | ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `goodstate`                | `@goodstate/store`         | 1, 2 | Entry skill. The mental model (every replica holds the whole state; sync engines merge from outside the store), schema builders, `Store`, `query`, `mutate`, `onChange`, merge semantics and the CRDT pitfalls. Which other skill to read for each further job.             |
| `goodstate-react`          | `@goodstate/react`         | 2    | `useQuery`, `useMutation`, selector equality, lists, detail screens and edit forms in an app that has a store.                                                                                                                                                              |
| `goodstate-react-setup`    | `@goodstate/react`         | 2    | Split from `goodstate-react` on 2026-12-20: `createStore`, the store module and where to connect engines in a React app.                                                                                                                                                    |
| `goodstate-sync`           | `@goodstate/sync-engine`   | 3    | `SyncEngine` lifecycle (`connect`, `ready`, `onError`, reconnecting), choosing a connector, running several engines on one store.                                                                                                                                           |
| `goodstate-server`         | `@goodstate/sse-connector` | 4    | The `GET` and `POST` routes on an existing backend, the server as a replica, keeping state across restarts with `redis-connector` or `durable-object-connector`.                                                                                                            |
| `goodstate-connector`      | `@goodstate/sync-engine`   | 5    | The connector contract, delegate naming, errors, testing a connector.                                                                                                                                                                                                       |
| `goodstate-schema-changes` | `@goodstate/schema`        | 6    | Which schema changes are safe once replicas are in the field, how replicas on different schema versions merge, and which backups still import. The backup how-to was dropped on 2026-12-20; the `goodstate` routing table points to the `@goodstate/backup` README instead. |

Every skill other than `goodstate` opens by telling the agent to read `goodstate` first.

### What `goodstate-schema-changes` teaches

Goodstate has no migrations, and none are planned, so the skill teaches only what the repository backs:

- **Add properties.** This is the safe change. Replicas on an older schema keep and pass on the new field (ADR-35, scenario 15a). Backup import fills missing properties with their defaults.
- **Tolerate unknown enumeration literals.** A new literal merges without error, but older builds receive a value their inferred type rules out. App code that indexes by the literal can crash, as the old kanban board does in scenario 15. The skill tells the agent to write code that handles values it doesn't know.
- **Stop on renames, type changes and removals.** These aren't supported, and backup import rejects them with `BackupSchemaMismatchError`. The agent explains the limit to the developer and offers to add a new property beside the old one rather than change the old one in place. It never invents a migration pattern that nothing in the repository tests.

### Inside a skill

Each skill lives at `packages/<package>/skills/<skill-name>/SKILL.md` and holds, in order:

1. Frontmatter whose `description` triggers on the words a developer uses: the package names, "Goodstate", and the job ("offline", "sync", "persist", "server route", "connector", "schema change", "backup").
2. The mental model for this job in a few sentences.
3. The job as steps, with complete, working code.
4. **Wrong patterns**: what an agent coming from other libraries tends to write, why it fails here, and what to write instead.
5. A pointer to the package README for the full API, named by its installed path (`node_modules/@goodstate/<package>/README.md`). A relative link would break when `npx skills add` copies only the skill folder (my call).

Facts come from the package READMEs, the tests and `examples/`. ADRs explain why a behavior exists and can supply a one-line reason in a wrong-pattern entry.

### Keeping skills true to the code (my call)

A test extracts the TypeScript code blocks from every `SKILL.md` and type-checks them against the workspace source, so an API change that breaks a skill fails CI in the same PR. Without this check, approach C's version pinning does not prevent drift.

Update, 2026-12-20: the repo-specific checker built in Task 1 was dropped before merge, to be replaced by a general tool in a follow-up. Until then, the `AGENTS.md` rule to change a skill in the same PR as its API is the only guard against drift.

### Distribution

- Add `skills` to `files` in each home package's `package.json`.
- Make `npx skills add pchalupa/goodstate` find the nested skills. If the CLI does not scan `packages/*/skills`, add whatever index or root-level entry it needs without moving the skills out of the packages.
- `main` carries skills for APIs not yet released, so the README's `npx skills add` command pins the latest release tag if the CLI accepts a ref. If it doesn't, the README says that this path follows `main` and the npm path matches the installed version (my call).
- pnpm links skills into `.agents/skills`, but Claude Code reads `.claude/skills`. Verify which agents each path reaches, and document the extra step for any agent it misses.
- A new **Agent skills** section in the root README shows both install paths, including the pnpm `permissions` entry. Each home package's README mentions its skill in one line.
- A Changeset covers the six home packages.

### Acceptance check

For each of the six jobs, write one task prompt that a developer might give their agent, for example "Add a todo list that persists offline and syncs across tabs" in a fresh Vite React app. Run it with and without the skills installed, three runs each, in Claude Code, plus one other agent if one is available. Install the packages from local `pnpm pack` tarballs, so the check runs before release. The skills pass when every run with the skills type-checks, runs, converges between two tabs or replicas where that applies, and contains none of the listed wrong patterns. A run without skills that passes doesn't fail the check. It means the prompt is too easy to show what the skill adds, so the prompt gets harder. The check runs once before the first skills are merged and isn't a release gate. Keep the prompts so the later benchmark can reuse them (my calls).

## Left to the builder

- The exact wording, length and examples in each skill, within the anti-goals.
- Optional frontmatter (`metadata.library_version`, a `requires` list like TanStack's).
- Whether a skill needs files beside `SKILL.md` (a `references/` folder) or fits in one file.
- How the code-block type-check is wired (a Vitest test in `test-config`, a script, or another place that runs in CI).
- Whether this repository's own `.agents/skills` links the new skills for local trial runs.
- Use the `writing-skills` and `writing-for-agents` skills while authoring.
