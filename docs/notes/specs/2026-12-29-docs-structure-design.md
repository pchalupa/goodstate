# Documentation structure for goodstate.dev

Choices marked "(my call)" are the design author's and were not discussed. Everything else was decided in the brainstorm.

## Intent

goodstate.dev is one page today: a hero, the playground and a "Quick start" button that opens the GitHub README. The documentation lives elsewhere, and each piece is written for another reader: package READMEs for someone on GitHub or npm, doc comments for an editor, agent skills for coding agents, ADRs for maintainers.

This design turns the site into the documentation written for people. A developer who arrives from a post can judge whether Goodstate fits their app, get from the playground to a working synced app, and find an adequate explanation of any fact they need, without leaving the site.

The reason to do it now is the announcement at the end of January 2027. The website analytics strategy (`docs/notes/plans/2026-12-21-website-analytics-strategy.md`, an uncommitted file in the worktree of the `docs/website-analytics-strategy` branch and still a proposal) ends its funnel at the click on "Quick start", which leaves the site today.

Goodstate is designed to be adopted in stages: an app can start with a schema and a store, and add sync engines and connectors later, without changing the code that reads and edits the state. The pages say so, and the order of the guides follows it.

The reader is an app developer who is evaluating Goodstate or building with it. Coding agents have the skills. They also read the site through `llms.txt`, but no page is written to them. Contributors to this repository are not the audience.

## Goals

1. **Fit.** Before installing anything, a reader can tell what Goodstate is, how it is adopted and how values merge. No page lists what Goodstate can't do: the owner dropped "Is it right for you" in the review of chapter 1.
2. **Start.** A reader gets from nothing to a store that persists on the device and syncs with a server they run.
3. **Jobs.** Every job an app developer does with Goodstate has a guide written for people: fourteen guides.
4. **Lookup.** The API of every public package can be looked up on the site, generated from the doc comments.
5. **Truth.** A guide can't fall behind the API without a check failing in the pull request that changes the API.
6. **No stubs.** The sidebar lists only pages that exist.
7. **Stages.** A reader sees that Goodstate is adopted one stage at a time, and what each stage adds.

## Non-goals

- A page per package. The READMEs stay the per-package documentation on GitHub and npm, complete as they are today.
- A page per ADR. The ADRs stay in `docs/decisions`.
- A Concepts section. Each guide explains what it needs, and "How it works" is the one page that is only explanation.
- Showing the skills on the site, or changing them.
- A Frameworks section. Guides for Next.js and React Native join the React group when the binding or the setup is ready.
- A comparison table against named libraries (my call).
- Versioned docs, translations, a blog, or changes to search.
- Documentation for contributors.

## Anti-goals

- A stub or "coming soon" page.
- A guide that contradicts the code. A stale guide is worse than none, because the reader trusts it.
- A page that talks to an agent ("tell the developer").
- A claim the code doesn't back, such as "never loses data". The voice rules in `docs/design/VISUAL_GUIDELINES.md` list the others.

## Constraints

- The site is Astro 7 with Starlight 0.43 in `website/`. A page is a file under `website/src/content/docs`, and its path is its URL.
- `website/src/components` is for generic components. A page's diagram lives in `website/src/diagrams` and a page's code in `website/src/samples` (the owner's review of chapter 1).
- Cloudflare Workers Builds deploys the site from `main`. The site therefore documents `main`, which can be ahead of the npm release, as the READMEs on GitHub already are.
- `/schemas/*` serves the JSON Schemas of the file formats and stays as it is.
- `starlight-llms-txt` builds `llms.txt`, `llms-full.txt` and `llms-small.txt` by rendering the pages, so every page also reaches agents.
- `website/public/_headers` sets a Content Security Policy that allows scripts from the site's own origin and PostHog only.
- Voice and look follow `docs/design/VISUAL_GUIDELINES.md`. Section 7 binds every page: short and exact, real names for things, a metaphor at most once per page as a gloss, `SyncState` values as status words. Its package names predate the rename to connectors, so use the current ones.
- `AGENTS.md` binds every code sample: no type casts, no `any`, `if` over ternaries, positive conditions, kebab-case file names.
- The site's pages and samples are authored only by Codex `gpt-6.3-astra` at high reasoning effort. Whoever runs a chapter plans it, briefs that author, verifies the result and reports. A wording problem goes back to that author and is not fixed by hand.
- The READMEs must stay complete. Every skill ends by sending the agent to the installed README for the full API, and the README is the package's page on npm.
- `docs/thesis` describes the concepts and the design in prose: the principles of local-first software, consistency models, CRDTs, replication topologies, and the design and evaluation of Goodstate. It is a source for explanations and for limits, next to the skills, READMEs and ADRs. It is a snapshot, so where it disagrees with the code, the READMEs, skills and tests win (my call).
- The owner plans to let an app define its own merge rules. A page therefore describes how each kind of value merges today, and doesn't say that the schema decides it (the owner's review of chapter 1).
- A store runs wherever the app's code runs: a browser tab, a server process, a serverless function, a script or a command-line tool. A page therefore doesn't say that the server keeps one long-lived store, although the `goodstate-server` skill does (the owner's review of chapter 1).
- The workspace uses TypeScript 7.0.2. TypeDoc 0.28.20, the latest release on 2026-12-29, supports TypeScript up to 6.0.
- The pull-request workflow (`.github/workflows/pull-request.yml`) runs lint, format, knip, `ts:check`, the tests and the website's end-to-end tests. It doesn't build the website.

## Approaches

| Approach                                                                                                                                                                                                                                               | Trade-off                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. A front door.** The site adds only the pages that exist nowhere (a quick start, fit, how it works) and links to the READMEs for the rest.                                                                                                         | About five pages and little to keep true. Readers leave after the intro, and search and `llms.txt` cover only those pages.                              |
| **B. The full docs, assembled from what exists.** A package's page is its README, the decisions are the ADRs, and the reference comes from the doc comments. Only the Start pages and the guides for jobs that span packages are written for the site. | One place to read and search, and a rendered page can't drift from its source. Pages written for npm and for maintainers are shown to an app developer. |
| **C. The full docs, written for the site**, with each README cut down to an install line and a link.                                                                                                                                                   | The best-shaped pages. It breaks the skills, which send agents to the installed README, and it empties the package's page on npm.                       |

**Chosen: B, then moved by three decisions.**

1. Guides are written for people. Rendering the skills as the guides was the alternative. Skills are for agents to read, and a human developer who needs to understand a fact should get adequate resources of their own.
2. There is no page per package and no page per ADR.
3. Each guide explains what it needs, so there is no Concepts section.

The result is a site written for people (Start, Guides, Examples) with a generated Reference. READMEs, skills and ADRs stay where they are, complete and unchanged, which is the difference from C. The accepted cost is that each job is now told three times: in a README, in a skill and in a guide. "Keeping guides true" below is the answer to that cost.

## Design

### The map

```
/                                   Landing and playground (exists)

Start
  /start/introduction/              Introduction
  /start/quick-start/               Quick start
  /start/how-it-works/              How it works

Guides
  State
    /guides/model-your-state/         Model your state
    /guides/read-and-write-state/     Read and write state
  React
    /guides/set-up-react/             Set up React
    /guides/build-screens/            Build screens
  Persistence and sync
    /guides/persist-on-the-device/    Persist on the device
    /guides/sync-between-tabs/        Sync between tabs
    /guides/sync-with-a-server/       Sync with a server
  Server
    /guides/run-a-sync-server/        Run a sync server
    /guides/keep-server-state/        Keep the server's state
  Going further
    /guides/change-a-shipped-schema/  Change a schema after you ship
    /guides/back-up-and-restore/      Back up and restore
    /guides/write-a-connector/        Write a connector
    /guides/test-your-app/            Test your app
    /guides/use-with-coding-agents/   Use with coding agents

Examples
  /examples/                        Examples

Reference
  /reference/…                      API by package
```

The sections, their order, the page titles and the five guide groups were decided in the brainstorm. The URLs are my call:

- Guide URLs are flat under `/guides/`. The groups exist only in the sidebar, so a guide can change group without changing its address.
- Addresses are permanent once posts and READMEs link to them. Settle them in the chapter that adds the page and don't rename them later.

### Start pages

| Page         | Covers                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Material                                                                                                                                                  |
| ------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Introduction | What Goodstate is. The parts: the schema, the store, and the sync engine with its connector. How it is adopted in stages, which gets the most room on the page: a schema and a store first, then a sync engine with a connector for the device's storage, for other tabs or for a server, each stage working without the next. Links to the playground, the live board and the quick start.                                                                                                                                                                                                                                                                | Root README intro. Each package's `description`. The thesis, "Design and Implementation of Goodstate".                                                    |
| Quick start  | One path in four steps, each runnable and each working without the next: a schema and a store in plain TypeScript, the same store read from React with `useQuery` and written with `store.mutate`, keeping it on the device and sharing it between tabs, syncing it with a server the reader runs. It starts small and each step adds to the files the reader already has: `src/store.ts` is written once and grows. Each step shows the file in full and doesn't mark the lines it adds: the owner dropped the marking in the review of chapter 1. The page says what to do and what the reader will see, and leaves the explanations to the other pages. | Root README "Quick start" and "Run a server". `examples/server`.                                                                                          |
| How it works | That an edit applies locally at once, while saving and sharing are separate steps. The shared facts in order (see "Shared facts"), without the one about roots, one diagram of replicas and their links, and the playground.                                                                                                                                                                                                                                                                                                                                                                                                                               | The "Mental model" of every skill. ADR-13, ADR-22, ADR-27, ADR-36 (replicate by exchanging state), ADR-37. The thesis, its design chapter and conclusion. |

Notes:

- The Introduction has no list of packages and doesn't count the React hook among the parts (the owner's review of chapter 1). The quick start and each guide's first step say what to install.
- The quick start never tells the reader to replace a file they have written, and it doesn't explain how the store works or warn about mistakes (the owner's review of chapter 1). "How it works" and the guides do that.
- There is no "Is it right for you" page. Chapter 1 wrote one, with what merges how, what Goodstate suits and nine limits, and the owner dropped it in the review. "How it works" still says how values merge. A limit that belongs to a job stays in that job's guide, as the guide rows say. The page's other limits are not on the site.
- The deployed example server holds the board's schema (`users`, `boards`, `language`) and ignores every other root, so the quick start can't sync its own schema through it. The reader runs a server instead, in memory, on Hono like `examples/server` (my call).
- The root README keeps its own quick start. It is the promotion surface on GitHub and npm, and it stays short. The site's quick start is the longer path.

### Guides

The first four groups follow the order in which an app adopts Goodstate: state, React, persistence and sync, then a server.

Every guide has the same shape (my call):

1. One paragraph: what the reader ends up with, and what they need first.
2. What to know first: the shared facts this job leans on, in a few sentences.
3. The job as steps, with complete, working code. The first step installs the packages the job needs. The Introduction has no list of packages, so the guides are where a reader learns what to install. A step adds to the files the reader already has and doesn't replace them (the owner's review of chapter 1).
4. Common mistakes: what people coming from other libraries write, why it fails here, and what to write instead. This is the skill's "Wrong patterns" told to a person.
5. Where to go next, with a link to the README of each package the guide used.

A guide that covers more than one connector opens with a table that says which one to pick (my call).

| Guide                          | Covers                                                                                                                                                                                                                                                                                                                                                                                   | Material                                                                                                                                                                                      |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Model your state               | The builders and `Infer`. Every property is required and starts at a default. Writing "no value". Dates as strings. Collections as arrays of objects with an `id` that stays unique across devices. Roots as the unit of sync, and how to split state into them. Mistakes: builders that don't exist, the whole app under one root, a counter, an index or `Date.now()` as an `id`.      | `goodstate` skill (step 1, wrong patterns). Schema README.                                                                                                                                    |
| Read and write state           | One store at module scope. `mutate` recipes, editing a row in place, why a spread copy is a new row. `query` snapshots and reference equality. `onChange`. Exchanging state between two stores by hand. Mistakes: writing outside `mutate`, `query` as a subscription, returning from a recipe, a store per component or request.                                                        | `goodstate` skill (steps 2 and 3, wrong patterns). Store README.                                                                                                                              |
| Set up React                   | The store module: `new Store(schema)` and its engines, no provider. Where engines are created and connected. Rendering after the saved state is merged. DevTools. Mistakes: a store created in a component, engines connected in render or in an effect, a provider.                                                                                                                     | `goodstate-react-setup` skill. React and react-devtools READMEs.                                                                                                                              |
| Build screens                  | Lists and rows with narrow selectors, and reordering. A detail screen whose row isn't there yet. Edit forms that don't overwrite another replica's edit. Mistakes: saving with a spread copy, copying a query result into `useState`, writing to a query result, `store.query` in render, Redux idioms.                                                                                  | `goodstate-react` skill (steps 2 to 4, wrong patterns). `examples/react`.                                                                                                                     |
| Persist on the device          | Which one: IndexedDB or `localStorage`. Engines start idle, so listeners come before `connect()`. For each connector: its name and default, what is stored where, a failed write, another tab that upgrades, deletes or clears the storage, and saved state that can't be read.                                                                                                          | `goodstate-sync` skill (steps 1 and 2). Indexdb-connector and local-storage-connector READMEs.                                                                                                |
| Sync between tabs              | `BroadcastConnector` beside `IndexDbConnector`, or `LocalStorageConnector` alone. What a channel holds and what it doesn't. Workers.                                                                                                                                                                                                                                                     | Broadcast-connector README. `goodstate-sync` skill (step 2).                                                                                                                                  |
| Sync with a server             | `SseConnector`. The engine's five states. `onError` and `onStateChange`. `retry()` and `reconnect()`, backoff and wake signals. `ready()`, `flush()` and `dispose()` in scripts, agents and server renders. Mistakes: no `connect()`, listeners after `connect()`, extending `SyncEngine`, calling the connector directly, writing before `ready()`, expecting a reconnect.              | `goodstate-sync` skill (steps 3 and 4, wrong patterns). Sync-engine and sse-connector READMEs. `examples/react/src/modules/sync/reconnect-with-backoff.ts`. `examples/node`.                  |
| Run a sync server              | The server is a replica. One URL, two methods. The two routes, complete, and how to mount them on Hono, Next.js, Express and Cloudflare Workers. Compression. Push limits. Authentication, CORS, answers and failures, revoking access, closing streams. Mistakes: a server package, echoing a push, a compressor that can't flush, accepting gzip only, overwriting instead of merging. | `goodstate-server` skill (step 1, `references/protocol.md`, wrong patterns). Sse-connector README. `examples/server`.                                                                         |
| Keep the server's state        | Why memory isn't enough. Which one: Redis or a Durable Object. `ready()` before each request and `flush()` after a push. For each connector: what is stored where, what happens between instances, limits, and its in-memory fake for tests. Other storage by hand. Mistake: a serverless server that keeps its state in memory only.                                                    | `goodstate-server` skill (step 2). Redis-connector and durable-object-connector READMEs. `examples/server/src/worker.ts`. Root README "Run a server".                                         |
| Change a schema after you ship | Old and new builds run side by side. Which changes are safe. Adding properties. Tolerating enumeration literals a build doesn't know. Deprecating instead of renaming, retyping or removing. Why there are no migrations. What old backups do.                                                                                                                                           | `goodstate-schema-changes` skill. Backup README "Importing".                                                                                                                                  |
| Back up and restore            | `Backup.export` and `Backup.import`. The file format and its `$schema`, which this site serves. How an import merges. Which schema changes a backup survives. The two errors.                                                                                                                                                                                                            | Backup README. ADR-42 (export backups as self-describing JSON).                                                                                                                               |
| Write a connector              | What a connector does and what the engine keeps for itself. The three methods and four delegate calls. A storage connector and a network connector. The `signal`. Errors. Testing through a `SyncEngine`. Mistakes: resolving `open` early, `connectorDidClose` from `close()`, an unsettled `send`, a second queue, swallowed failures.                                                 | `goodstate-connector` skill. Sync-engine README "Writing a connector" and "Replica".                                                                                                          |
| Test your app                  | Resetting roots between tests. A second store as another replica. React components under `act`. Connectors against a fake wire: `MemoryRedis`, `MemoryStorage`.                                                                                                                                                                                                                          | `goodstate-react` skill (step 5). `goodstate-connector` skill (step 2). The "Testing" sections of the redis and durable-object READMEs. This guide has the thinnest material of the fourteen. |
| Use with coding agents         | What the skills are and which job each covers. Installing them from `main` or from the installed packages. `llms.txt` on this site.                                                                                                                                                                                                                                                      | Root README "Agent skills". `docs/notes/specs/2026-12-19-agent-skills-design.md`.                                                                                                             |

A guide states the facts a reader needs to do the job and to choose between options. It doesn't copy a README: for the details beyond the job it links to the package's README.

### Examples and Reference

- **Examples** is one written page (my call): each example, what it shows, the packages it uses, its source, and its live address where it has one. Material: root README "Examples" and the example READMEs.
- **Reference** is generated from the doc comments for every public package, the six building blocks (`entities`, `time`, `id`, `observable`, `guards`, `cache`) included. There are no hand-written reference pages (my call): the wire protocol is in "Run a sync server" and the backup format in "Back up and restore".

### Shared facts

Guides explain what they need, so the same fact would be written into several of them. "How it works" explains each shared fact in full, with the diagram and the playground. A guide states the part its job needs in its own words and links there. There are no shared snippets: chapter 1 had them, only one page used them, and the owner had them inlined. Extract one only when two pages need the same text word for word.

The facts:

- Every replica holds the whole state.
- A root is a top-level schema property, and it is the unit of sync. The owner dropped its section from "How it works" in the review of chapter 1, so a guide that needs it explains it.
- How values merge: single values, objects, arrays, removed rows.
- Sync engines attach to the store from outside.
- The sync engine's five states.
- The server is a replica.

### Keeping guides true

Each job is told in a README, a skill and a guide. These guards keep the guide from drifting (my calls):

1. **Samples are files.** A code sample is a real `.ts` or `.tsx` file under `website/`, and the page embeds it with a raw import and Starlight's `Code` component. The website's `ts:check` covers every file in its folder, and workspace packages resolve to their source, so a sample that stops compiling fails the pull request that changed the API. This is not built yet. Chapter 1 proves it first: the embed renders, `tsc` checks the file, the code appears in `llms-full.txt`, and knip doesn't report the sample. If it can't be made to work, fall back to fenced blocks with a checker.
2. **Mistakes stay fenced blocks.** Many of them don't compile, which is the point of showing them.
3. **One full explanation per shared fact**, in "How it works", as above.
4. **The same-PR rule.** `AGENTS.md` gains a line next to the skills rule: guides under `website/src/content/docs/guides` describe the API for people, so change a guide in the same pull request as the API it describes.
5. **Links are checked.** `starlight-links-validator` fails the build on a broken internal link, and the pull-request workflow builds the website so that happens before merge.

### Reaching the docs

- The landing page's "Quick start" button opens `/start/quick-start/`.
- Chapter 1 changes the button's address and adds no tracking code (my call). PostHog loads on every page and records a pageview, so reaching the quick start is visible without a new event.
- The analytics strategy defines its "Quick start clicked" action on the GitHub address and assumes a one-page site. The action lives in the PostHog project, not in the repository, so the project's owner redefines it on the new address. Chapter 1 doesn't wait for that, and its pull request says that the address changed.
- The chapters don't edit any README (my call). The analytics strategy already plans one link to the site in the root README and in every package README, with its own UTM values, and that work owns those links. npm shows the README a package was published with, so a link is better added once than chapter by chapter. When that work adds the links, a README whose package has a guide can point at the guide.
- `llms.txt` tells an agent that the skills exist and how to install them, through the plugin's `details` option (my call). The pages stay written for people.

### Chapters

The implementation is split chapter by chapter. Each chapter gets its own plan and its own pull request. The order is my call.

| #   | Chapter              | Pages                                                                                                         | Also delivers                                                                                                                                                                                            |
| --- | -------------------- | ------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Start                | Introduction, Quick start, How it works                                                                       | The sidebar. The "Quick start" button. The sample mechanism, proven, with React and JSX in the site's type check. Link checking in the pull-request workflow. The `AGENTS.md` rule. The `llms.txt` note. |
| 2   | Examples             | Examples                                                                                                      |                                                                                                                                                                                                          |
| 3   | State                | Model your state, Read and write state                                                                        |                                                                                                                                                                                                          |
| 4   | React                | Set up React, Build screens                                                                                   |                                                                                                                                                                                                          |
| 5   | Persistence and sync | Persist on the device, Sync between tabs, Sync with a server                                                  |                                                                                                                                                                                                          |
| 6   | Server               | Run a sync server, Keep the server's state                                                                    |                                                                                                                                                                                                          |
| 7   | Going further        | Change a schema after you ship, Back up and restore, Write a connector, Test your app, Use with coding agents |                                                                                                                                                                                                          |
| 8   | Reference            | API by package                                                                                                | The tooling choice.                                                                                                                                                                                      |

Rules for every chapter:

- Its pull request adds its pages, its samples and its sidebar entries. Nothing is listed before it exists.
- A page links only to pages that exist. Where it would link to a page from a later chapter, it links to the README section that covers the topic, and the later chapter replaces those links.
- Examples comes second because it is one page and gives the Start pages somewhere to send a reader who wants to see a whole app.
- The announcement gets the chapters merged by then. Chapters 1 to 6 take a reader from the quick start to an app with a server.

### Dependencies and known issues

- **Delta sync** is in progress on another branch (a draft ADR-43, "send deltas to merging replicas"). It would change "every change resends its whole root". No page states that today, and "Run a sync server" will. Whichever merges second updates the other.
- **The Next.js binding, the MCP server and the file-system connector** are in progress on other branches. Each adds to an existing group or guide when it merges: a guide in React, a section in "Use with coding agents", a connector in a persistence guide.
- **`docs/design/diagrams.md` is stale.** It draws the example server as a relay that never merges. Pages follow ADR-22: the server is a merging replica. Fixing that file is outside this design.
- **Reference tooling.** TypeDoc can't run on TypeScript 7 today. API Extractor bundles its own TypeScript 6 and reads built declarations. Chapter 8 chooses, and nothing else waits for it.
- **Spell check.** `spell:check` covers `.md` and not `.mdx`.

## Left to the builder

- The wording, length and examples of each page, within its row above.
- Sidebar labels, and whether the five guide groups sit under one "Guides" group or at the top level.
- Which Starlight components a page uses (steps, tabs, cards, asides).
- Where sample files live, and how they are named.
- Whether "How it works" embeds the playground or links to the one on the landing page. The docs column is narrower than the landing page.
- The diagram on "How it works": Mermaid by the rules in `docs/design/diagrams.md`, or drawn.
- Page descriptions for search engines and social cards.
- The Reference tooling.
- The plan and the task breakdown of each chapter.
