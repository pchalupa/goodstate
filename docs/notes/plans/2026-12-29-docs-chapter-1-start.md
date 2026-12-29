# Docs Chapter 1 (Start) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Put the four Start pages on goodstate.dev (Introduction, Quick start, Is it right for you, How it works) on a frame that type-checks every code sample, checks every internal link and lists only pages that exist.

**Architecture:** Pages are MDX files under `website/src/content/docs/start/`. A code sample is a real TypeScript file under `website/src/samples/` that the page embeds with a raw import and Starlight's `Code` component, so `tsc`, oxlint and knip see it. A fact that several pages share is an MDX snippet under `website/src/snippets/` that pages import. `starlight-links-validator` fails the build on a broken internal link, and the pull-request workflow builds the site.

**Tech Stack:** Astro 7, Starlight 0.43, MDX, TypeScript 7, Vitest 5, Playwright, Hono 5 (the quick start's server sample), pnpm workspace.

**Spec:** [`docs/notes/specs/2026-12-29-docs-structure-design.md`](../specs/2026-12-29-docs-structure-design.md). Read it before any task. This plan covers chapter 1 of its "Chapters" table.

**Tried before this plan was written.** Each mechanism below was built in throwaway files on 2026-12-29, checked and removed again, so Task 1 needs no fallback:

- A `?raw` import with `Code` renders the file, and the code reaches `llms-full.txt` as a fenced block.
- `pnpm --filter website ts:check` fails on a sample with a type error (`error TS2322`) and passes `.tsx` samples once `website/tsconfig.json` sets `"jsx": "react-jsx"`.
- knip reports a sample's exports as unused until `knip.json` lists the samples as entries.
- An MDX snippet outside `src/content/docs` renders inside a page and reaches `llms-full.txt`.
- `starlight-links-validator` 0.27.2 installs under `minimumReleaseAge`, fails the build on a broken link, and reports the playground's `#playground` anchor as invalid until it is excluded.
- The server sample and both test files in this plan passed as written, and the echo test fails when the sender check is removed.

## Decisions this plan makes

Change any of these before execution starts. Every task below assumes them.

| #   | Decision                                                                                                                                                                                     | Why                                                                                                                                              |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | A sample folder is the reader's project at one step: `website/src/samples/quick-start/step-1` to `step-4`. From step 2 on, `schema.ts` is `export { schema } from "../step-1/schema";`.      | The page shows the raw file, so a relative import must be the one the reader writes (`./schema`). The re-export keeps one source for the schema. |
| 2   | The quick start assumes a React app with TypeScript, such as one from Vite. Every file goes in its `src/`, the server too (`src/server.ts`, `src/start-server.ts`), and runs with `npx tsx`. | One folder keeps the shared `./schema` import true on both sides, and the reader needs no second project.                                        |
| 3   | Embedded samples get no line highlighting.                                                                                                                                                   | Line numbers in a page go stale without a check failing when the sample changes.                                                                 |
| 4   | "How it works" links to the playground on the landing page and doesn't embed it.                                                                                                             | The playground's three-column grid switches on the viewport's width, not its container's, so the docs column would squeeze it.                   |
| 5   | The diagram on "How it works" is an inline SVG in an Astro component, not Mermaid.                                                                                                           | The site has no Mermaid renderer, and its Content Security Policy allows scripts from its own origin only.                                       |
| 6   | The website becomes a Vitest project, and the server sample has tests next to it.                                                                                                            | A sample that compiles can still be wrong. The server has to accept what `SseConnector` really sends.                                            |
| 7   | A test scans pages and snippets for phrases the spec bans.                                                                                                                                   | The spec's anti-goals ("never loses data", a page that talks to an agent) are otherwise checked by nobody.                                       |
| 8   | `spell:check` gains `.mdx`.                                                                                                                                                                  | The spec lists the gap as a known issue, and these are the first prose pages. The check passes on today's `.mdx` files.                          |
| 9   | The `AGENTS.md` rule covers every page under `website/src/content/docs`, not only `guides`.                                                                                                  | The Start pages describe the API too.                                                                                                            |
| 10  | Pages land in this order: Quick start, How it works, Is it right for you, Introduction. The sidebar shows the final order from the start.                                                    | A page may link only to pages that exist. Introduction links to the other three, so it comes last.                                               |

## Global Constraints

- Addresses and titles are fixed: `/start/introduction/` "Introduction", `/start/quick-start/` "Quick start", `/start/is-it-right-for-you/` "Is it right for you", `/start/how-it-works/` "How it works".
- No stubs. The sidebar lists a page only once it exists, and a page links only to pages that exist. Where a page would link to a guide from a later chapter, it links to the README section on GitHub that covers the topic (`https://github.com/pchalupa/goodstate/tree/main/packages/<name>`). Later chapters find those links by that address and replace them.
- State only what a skill, a README, an ADR or a test states, or what follows directly from them. Each task names its sources. Never invent an API or an option.
- Pages are written for people. No page addresses an agent.
- Voice follows section 7 of `docs/design/VISUAL_GUIDELINES.md`: short and exact, one idea per sentence, no exclamation marks, a metaphor at most once per page as a gloss. Status words are the `SyncState` values `idle`, `connecting`, `connected`, `disconnected` and `disposed`. Say "replica", "store" and "sync engine". Say "merges concurrent changes", never "never loses data" or "nothing is lost".
- Use the current package names (`indexdb-connector`, `sse-connector`), not the pre-rename names in `VISUAL_GUIDELINES.md`. The server is a merging replica (ADR-22), not the relay that `docs/design/diagrams.md` describes.
- The pages describe `main` as it is when a task runs. If delta sync (the draft ADR-43) has merged by then, "a change sends its whole root" is no longer true: follow the merged skills and READMEs, not this plan's wording.
- Code samples follow `AGENTS.md`: no type casts, no `any`, `if` over ternaries, positive conditions, kebab-case file names, no comments other than JSDoc. They import only published `@goodstate/*` entry points, `react`, `hono`, `@hono/node-server` and web or Node standard APIs.
- Code that is wrong on purpose stays a fenced block in the page, because it doesn't compile.
- Don't edit the root README, any README under `packages/`, any skill, or anything under `docs/design`. Add no tracking code.
- `website` is private, so no Changeset.
- MDX pages and snippets must pass `oxfmt`, which formats `.mdx`.
- Never `git commit` unless the user asked for commits in the executing session. Every "Commit" step is subject to that.
- Each task ends green on all of these, run from the repository root:

  ```sh
  pnpm ts:check
  pnpm lint:check
  pnpm format:check
  pnpm clutter:check
  pnpm spell:check
  pnpm test
  pnpm --filter website build
  pnpm --filter website test:e2e
  ```

  `pnpm --filter website build` must print `All internal links are valid.` The end-to-end tests need `pnpm exec playwright install chromium` once, run from `website/`.

## Review Focus

1. **A sample that compiles but doesn't work.** `SseConnector` gzips its pushes and tags both requests with a `client` id. The quick start's server must merge a gzipped push and a plain one, and must not send a client its own push back. Task 2 pins all three in `server.test.ts`.
2. **The app and the server on different origins.** A Vite app on port 5173 reaches the server on port 3001, so without CORS the stream and every push fail in the browser while the server tests pass. Task 2 pins the preflight and the stream's headers.
3. **A link to a page that doesn't exist yet.** Later chapters aren't written, and a link to `/guides/…` would 404. Task 1 turns on link validation, proves it with a broken link, and builds the site in the pull-request workflow.
4. **An API change that breaks a sample without anyone noticing.** Task 1 proves that `ts:check` fails on a broken sample before any page depends on it.
5. **A page that claims more than the code does, or talks to an agent.** Drafted prose drifts toward "never loses data". Task 4 adds a test that scans every page and snippet for the banned phrases, and proves it with one.

## File map

| File                                                     | Responsibility                                                     | Task       |
| -------------------------------------------------------- | ------------------------------------------------------------------ | ---------- |
| `website/src/content/docs/start/quick-start.mdx`         | The quick start page                                               | 1, 2, 5    |
| `website/src/content/docs/start/how-it-works.mdx`        | The shared facts in order, the diagram, the link to the playground | 3, 4, 5    |
| `website/src/content/docs/start/is-it-right-for-you.mdx` | What merges how, what it suits, what it can't do                   | 4, 5       |
| `website/src/content/docs/start/introduction.mdx`        | What Goodstate is, the parts, what to install                      | 5          |
| `website/src/samples/quick-start/step-*/`                | The reader's project at each step of the quick start               | 1, 2       |
| `website/src/samples/quick-start/step-4/server.test.ts`  | Tests of the server sample                                         | 2          |
| `website/src/snippets/*.mdx`                             | One shared fact each, without headings                             | 3          |
| `website/src/components/replicas-diagram.astro`          | The figure on "How it works"                                       | 3          |
| `website/src/voice.test.ts`                              | The banned-phrase scan                                             | 4          |
| `website/e2e/start.spec.ts`                              | Browser tests of the Start pages                                   | 1 to 5     |
| `website/astro.config.ts`                                | Sidebar, link validator, the `llms.txt` note                       | 1, 3, 4, 5 |
| `website/vitest.config.ts`, `vitest.config.mts`          | The website as a Vitest project                                    | 2          |
| `website/package.json`, `website/tsconfig.json`          | Dependencies the samples import, JSX for `.tsx` samples            | 1, 2       |
| `knip.json`, `package.json`                              | Samples as knip entries, `.mdx` in the spell check                 | 1          |
| `.github/workflows/pull-request.yml`                     | Building the website on every pull request                         | 1          |
| `AGENTS.md`, `website/README.md`                         | The same-PR rule, and how pages, samples and snippets work         | 1, 2, 3    |

---

### Task 1: The frame, and the first three steps of "Quick start"

**Files:**

- Modify: `website/package.json`, `pnpm-lock.yaml`
- Modify: `website/tsconfig.json`
- Modify: `knip.json`
- Modify: `package.json`
- Modify: `website/astro.config.ts`
- Modify: `website/src/content/docs/index.mdx`
- Modify: `.github/workflows/pull-request.yml`
- Modify: `AGENTS.md`
- Modify: `website/README.md`
- Create: `website/src/samples/quick-start/step-1/schema.ts`, `step-1/store.ts`
- Create: `website/src/samples/quick-start/step-2/schema.ts`, `step-2/store.ts`, `step-2/todo-list.tsx`
- Create: `website/src/samples/quick-start/step-3/schema.ts`, `step-3/store.ts`
- Create: `website/src/content/docs/start/quick-start.mdx`
- Test: `website/e2e/start.spec.ts`

**Interfaces:**

- Produces the sample convention of decision 1, and this embed, which every later page uses:

  ```mdx
  import { Code } from "@astrojs/starlight/components";

  import schemaSample from "../../../samples/quick-start/step-1/schema.ts?raw";

  <Code code={schemaSample} lang="ts" title="src/schema.ts" />
  ```

  `title` is the file's path in the reader's project.

- Produces `schema`, exported by `step-1/schema.ts`: `new Schema({ todos: array(object({ id: string(), title: string(), done: boolean() })) })`.
- Produces the sidebar entry `{ label: "Start", items: ["start/quick-start"] }` in `website/astro.config.ts`. Later tasks add slugs to `items`.
- Produces `website/e2e/start.spec.ts` with one `test.describe("Start", …)` block that later tasks extend, and `const content = ".sl-markdown-content";` as the selector of a page's body.
- Produces the page's last section, `## Where to go next`. Task 2 inserts step 4 above it.

- [x] **Step 1: Write the failing end-to-end tests** in `website/e2e/start.spec.ts`:

  ```ts
  import { expect, test } from "@playwright/test";

  const content = ".sl-markdown-content";

  test.describe("Start", () => {
  	test("opens the quick start from the landing page", async ({ page }) => {
  		await page.goto("/");

  		const quickStart = page.getByRole("link", { name: "Quick start" });

  		await expect(quickStart).toHaveAttribute("href", "/start/quick-start/");
  		await quickStart.click();
  		await expect(page.getByRole("heading", { level: 1, name: "Quick start" })).toBeVisible();
  	});

  	test("lists the Start pages in the sidebar", async ({ page }) => {
  		await page.goto("/start/quick-start/");

  		await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveText(["Quick start"]);
  	});

  	test("shows each step's source", async ({ page }) => {
  		await page.goto("/start/quick-start/");

  		const sources = page.locator(`${content} figure`);

  		await expect(sources.filter({ hasText: "src/schema.ts" }).first()).toContainText("new Schema(");
  		await expect(sources.filter({ hasText: "src/todo-list.tsx" }).first()).toContainText("useQuery(");
  		await expect(sources.filter({ hasText: "src/store.ts" }).last()).toContainText("new BroadcastConnector(");
  	});
  });
  ```

- [x] **Step 2: Run** `pnpm --filter website test:e2e`. Expect: the three new tests FAIL, the first on the `href` (it is the GitHub address), and the playground test passes.
- [x] **Step 3: Add the dependencies.** In `website/package.json` add to `devDependencies`: `"@goodstate/broadcast-connector": "workspace:^"`, `"@goodstate/indexdb-connector": "workspace:^"`, `"@goodstate/react": "workspace:^"`, `"@types/react": "catalog:"`, `"react": "catalog:"`, `"starlight-links-validator": "^0.27.2"`. Run `pnpm install`. Expect: `✓ Lockfile passes supply-chain policies`.
- [x] **Step 4: Configure the checks.**
  - `website/tsconfig.json`: add `"compilerOptions": { "jsx": "react-jsx" }`.
  - `knip.json`: add the workspace `"website": { "entry": ["src/samples/**/*.{ts,tsx}"] }`.
  - `package.json`: change the `spell:check` glob to `**/*.{ts,tsx,json,md,mdx,tex}`.
- [x] **Step 5: Write the samples.** Each is the whole file the reader has at that step.

  | File                   | Holds                                                                                                                                                                                                                                             |
  | ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `step-1/schema.ts`     | The `schema` export above, and nothing else.                                                                                                                                                                                                      |
  | `step-1/store.ts`      | `export const store = new Store(schema);`, an `onChange` listener that logs `store.query((state) => state.todos)`, then one `mutate` that pushes `{ id: crypto.randomUUID(), title: "Write the docs", done: false }`.                             |
  | `step-2/schema.ts`     | `export { schema } from "../step-1/schema";` The same line in `step-3/schema.ts`.                                                                                                                                                                 |
  | `step-2/store.ts`      | `export const { store, useQuery, useMutation } = createStore(schema);`                                                                                                                                                                            |
  | `step-2/todo-list.tsx` | `export function TodoList()`: reads `useQuery((data) => data.todos)`, adds a todo from a text input with `crypto.randomUUID()` as its `id`, and toggles `done` by finding the row by `id` in the draft and assigning the field. No spread copies. |
  | `step-3/store.ts`      | `step-2/store.ts` plus two engines, `new SyncEngine(store, new IndexDbConnector("quick-start"))` and `new SyncEngine(store, new BroadcastConnector("quick-start"))`. Each gets `onError((error) => console.error(error))` before `connect()`.     |

- [x] **Step 6: Run** `pnpm --filter website ts:check`. Expect: no `error TS` lines.
- [x] **Step 7: Prove the guard.** In `step-1/store.ts` change `done: false` to `done: "no"` and run `pnpm --filter website ts:check`. Expect: `src/samples/quick-start/step-1/store.ts(…): error TS2322`. Restore the line and run it again. Expect: no errors.
- [x] **Step 8: Configure the site** in `website/astro.config.ts`:
  - Import `starlightLinksValidator` from `"starlight-links-validator"` and put `starlightLinksValidator({ exclude: ["#playground", "/#playground"] })` first in `plugins`. The playground's anchor lives in an Astro component, where the validator can't see it.
  - Add `sidebar: [{ label: "Start", items: ["start/quick-start"] }]` to the Starlight options.
- [x] **Step 9: Write the page** `website/src/content/docs/start/quick-start.mdx`, with `title: Quick start` and `description: Build a todo list that keeps working offline, saves on the device and syncs with a server you run.`

  | Section                                        | Holds                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Sources                                                                              |
  | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
  | Opening                                        | What the reader ends with. What they need: a React app with TypeScript, such as `npm create vite@latest my-app -- --template react-ts`. Every file below goes in its `src/`.                                                                                                                                                                                                                                                                                 |                                                                                      |
  | `## 1. Describe the state`                     | `npm install @goodstate/store @goodstate/schema`. `src/schema.ts` and `src/store.ts` from `step-1`. `npx tsx src/store.ts` prints one array with the todo. Every property is required and starts at a default. `mutate` commits what its recipe changes as one change, and `query` runs its selector once.                                                                                                                                                   | `goodstate` skill, step 1 and 2. Store README.                                       |
  | `## 2. Read and write it from React`           | `npm install @goodstate/react`. `src/store.ts` from `step-2` replaces the earlier one, `src/todo-list.tsx` is new, and `src/App.tsx` renders `<TodoList />`. `createStore` creates the same store and returns hooks bound to it. There is no provider. A row is edited in place: found by `id`, then assigned.                                                                                                                                               | Root README "Quick start". `goodstate-react-setup` skill. `goodstate` skill, step 2. |
  | `## 3. Keep it on the device and in every tab` | `npm install @goodstate/sync-engine @goodstate/indexdb-connector @goodstate/broadcast-connector`. `src/store.ts` from `step-3`. Reload: the todos are still there. Open a second tab: a todo added in one appears in the other. Each engine links the store to one connector. Engines start idle, so listeners come before `connect()`. The database and the channel are named after the app, because the default name is shared by every app on the origin. | Root README "Quick start". `goodstate-sync` skill, step 1.                           |
  | `## Where to go next`                          | Links to the playground (`/#playground`) and to the READMEs of `store`, `schema`, `react` and `sync-engine` on GitHub.                                                                                                                                                                                                                                                                                                                                       |                                                                                      |

- [x] **Step 10: Point the landing page at it.** In `website/src/content/docs/index.mdx`, change the second hero action to `link: /start/quick-start/` and `icon: right-arrow`. Keep `text: Quick start` and `variant: minimal`.
- [x] **Step 11: Run** `pnpm --filter website build`. Expect: `All internal links are valid.` and `Complete!`.
- [x] **Step 12: Prove the link check.** Add `[x](/guides/model-your-state/)` to the page and build. Expect: `invalid link` under `start/quick-start.mdx` and `Links validation failed.` Remove the link and build again. Expect: `All internal links are valid.`
- [x] **Step 13: Build the site in pull requests.** In `.github/workflows/pull-request.yml`, add `- run: pnpm --filter website build` after `- run: pnpm ts:check` in the `code-quality` job.
- [x] **Step 14: Document the frame.**
  - `AGENTS.md`, after the skills rule:

    ```md
    - Pages in `website/src/content/docs` document the public API for people, with their code in `website/src/samples` and shared facts in `website/src/snippets`: change them in the same PR as the API they describe.
    ```

  - `website/README.md`: replace the sentence about where pages live with a "Pages" section. It says that pages are MDX and their path is their URL, that the sidebar in `astro.config.ts` lists pages by hand, that samples live in `src/samples` with one folder per page and step and are embedded with a `?raw` import so `pnpm ts:check` checks what the page shows, and that `pnpm build` fails on a broken internal link.
- [x] **Step 15: Run** `pnpm --filter website test:e2e`. Expect: 4 passed. Run the global checks.
- [ ] **Step 16: Commit** with the message "Add quick start page to website".

### Task 2: The server step of "Quick start"

**Files:**

- Modify: `website/package.json`, `pnpm-lock.yaml`
- Modify: `vitest.config.mts`
- Create: `website/vitest.config.ts`
- Create: `website/src/samples/quick-start/step-4/schema.ts`, `step-4/store.ts`, `step-4/server.ts`, `step-4/start-server.ts`
- Modify: `website/src/content/docs/start/quick-start.mdx`
- Modify: `website/README.md`
- Test: `website/src/samples/quick-start/step-4/server.test.ts`
- Test: `website/e2e/start.spec.ts`

**Interfaces:**

- Consumes: the sample convention, `schema`, the embed and the page from Task 1.
- Produces: `step-4/server.ts` exporting `app` (a `Hono` instance that serves `/sync`) and `store` (`Store<typeof schema>`), with nothing that listens on a port.
- Produces: the website as a Vitest project. `pnpm exec vitest --run --project website` runs its tests, and a sample's test sits next to it as `*.test.ts`.

- [x] **Step 1: Make the website a Vitest project.**
  - `website/package.json`, `devDependencies`: `"@goodstate/sse-connector": "workspace:^"`, `"@hono/node-server": "catalog:"`, `"@types/node": "catalog:"`, `"hono": "^5.0.3"`, `"vitest": "catalog:"`. Run `pnpm install`.
  - `vitest.config.mts`: `projects: ["packages/*", "examples/*", "website"]`.
  - `website/vitest.config.ts`, so Vitest leaves the Playwright specs alone:

    ```ts
    import { defineConfig } from "vitest/config";

    export default defineConfig({
    	test: {
    		exclude: ["**/node_modules/**", "e2e/**"],
    	},
    });
    ```

  - `step-4/schema.ts`: `export { schema } from "../step-1/schema";`

- [x] **Step 2: Write the failing test** `website/src/samples/quick-start/step-4/server.test.ts`:

  ```ts
  import zlib from "node:zlib";

  import { SseCodec } from "@goodstate/sse-connector/sse-codec";
  import { Store } from "@goodstate/store";
  import { afterEach, describe, expect, it } from "vitest";

  import { schema } from "./schema";
  import { app, store } from "./server";

  const origin = "http://localhost:5173";
  const codec = new SseCodec();

  /** Returns the sync URL as the connector of `client` requests it. */
  const urlOf = (client: string) => `http://localhost/sync?${SseCodec.queryParams.client}=${client}`;

  /** Returns the body of a push that adds one todo titled `title`. */
  const pushOf = (title: string) => {
  	const source = new Store(schema);

  	source.mutate((draft) => {
  		draft.todos.push({ id: crypto.randomUUID(), title, done: false });
  	});

  	return codec.encode({ kind: "entries", entries: source.encode().data }).data;
  };

  /** Opens the stream of `client` and returns a function that reads its next event. */
  const open = async (client: string) => {
  	const response = await app.request(urlOf(client), { headers: { Origin: origin } });
  	const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();
  	let text = "";

  	const next = async () => {
  		while (!text.includes("\n\n")) {
  			const chunk = await reader?.read();

  			if (chunk?.value === undefined) throw new Error("The stream ended before the next event.");

  			text += chunk.value;
  		}

  		const [event = "", ...rest] = text.split("\n\n");

  		text = rest.join("\n\n");

  		return event;
  	};

  	return { response, next, close: () => reader?.cancel() };
  };

  const titles = () => store.query((state) => state.todos.map((todo) => todo.title));

  describe("quick start server", () => {
  	afterEach(() => {
  		store.mutate((draft) => {
  			draft.todos = [];
  		});
  	});

  	it("opens the stream with a snapshot of every root", async () => {
  		const stream = await open("a");

  		expect(stream.response.headers.get("Content-Type")).toContain("text/event-stream");
  		expect(await stream.next()).toMatch(/^event: snapshot\ndata: .*"todos"/);
  		await stream.close();
  	});

  	it("merges a plain JSON push", async () => {
  		const response = await app.request(urlOf("a"), {
  			method: "POST",
  			headers: { "Content-Type": "application/json", Origin: origin },
  			body: pushOf("Plain"),
  		});

  		expect(response.status).toBe(204);
  		expect(titles()).toStrictEqual(["Plain"]);
  	});

  	it("merges a gzipped push, as SseConnector sends it", async () => {
  		const response = await app.request(urlOf("a"), {
  			method: "POST",
  			headers: { "Content-Type": "application/json", "Content-Encoding": "gzip", Origin: origin },
  			body: new Uint8Array(zlib.gzipSync(pushOf("Gzipped"))),
  		});

  		expect(response.status).toBe(204);
  		expect(titles()).toStrictEqual(["Gzipped"]);
  	});

  	it("streams a push to other clients and not back to its sender", async () => {
  		const sender = await open("a");
  		const other = await open("b");

  		await sender.next();
  		await other.next();
  		await app.request(urlOf("a"), { method: "POST", body: pushOf("From a") });
  		await app.request(urlOf("b"), { method: "POST", body: pushOf("From b") });

  		const toOther = await other.next();
  		const toSender = await sender.next();

  		expect(toOther).toMatch(/^event: entries\n/);
  		expect(toOther).toContain("From a");
  		expect(toOther).not.toContain("From b");
  		expect(toSender).toContain("From b");
  		expect(titles().toSorted()).toStrictEqual(["From a", "From b"]);
  		await sender.close();
  		await other.close();
  	});

  	it("answers a browser on another origin", async () => {
  		const preflight = await app.request(urlOf("a"), {
  			method: "OPTIONS",
  			headers: {
  				Origin: origin,
  				"Access-Control-Request-Method": "POST",
  				"Access-Control-Request-Headers": "content-type,content-encoding",
  			},
  		});
  		const stream = await open("a");

  		expect(preflight.headers.get("Access-Control-Allow-Origin")).toBe("*");
  		expect(preflight.headers.get("Access-Control-Allow-Headers")).toBe("content-type,content-encoding");
  		expect(stream.response.headers.get("Access-Control-Allow-Origin")).toBe("*");
  		await stream.close();
  	});
  });
  ```

- [x] **Step 3: Run** `pnpm exec vitest --run --project website`. Expect: FAIL, because `./server` doesn't exist.
- [x] **Step 4: Implement `step-4/server.ts`.** It is `examples/server/src/server.ts` cut down to what a first run needs: no stream compression, heartbeat, failure answers or options.
  - `export const store = new Store(schema);` and `export const app = new Hono();`
  - `app.use(cors())` from `hono/cors`.
  - `GET /sync` with `streamSSE` from `hono/streaming`: subscribe to `store.onChange` first, then write a `snapshot` event with `store.encode().data`, then stay open until `stream.onAbort`, then unsubscribe. The listener writes an `entries` event unless the change comes from this stream's own `client`, read from the query parameter `SseCodec.queryParams.client`.
  - `POST /sync`: read the body, gunzip it with `node:zlib` and `maxOutputLength: 32 * 1024 * 1024` when `Content-Encoding` is `gzip`, decode it with `codec.decode("entries", text)`, and merge its `entries`. Mark the pushing client only around `store.merge`, in `try` and `finally`. Answer `204`.
  - Events are written with `stream.writeSSE(codec.encode(message))`, where `codec` is one `SseCodec`.
- [x] **Step 5: Run** `pnpm exec vitest --run --project website`. Expect: `Tests  5 passed`.
- [x] **Step 6: Write the two files around it.**
  - `step-4/start-server.ts`: `serve({ fetch: app.fetch, port: 3001 }, …)` from `@hono/node-server`, logging `Serving http://localhost:3001/sync`.
  - `step-4/store.ts`: `step-3/store.ts` plus `const remote = new SyncEngine(store, new SseConnector(new URL("http://localhost:3001/sync")));`. An `onStateChange` listener on `remote` calls `remote.retry()` after `5_000` ms when the state is `"disconnected"`. All three engines get `onError` before `connect()`.
- [x] **Step 7: Extend the end-to-end test** "shows each step's source" in `website/e2e/start.spec.ts`:

  ```ts
  await expect(sources.filter({ hasText: "src/server.ts" }).first()).toContainText("streamSSE(");
  await expect(sources.filter({ hasText: "src/store.ts" }).last()).toContainText("new SseConnector(");
  ```

  The second line replaces the `new BroadcastConnector(` assertion. Run `pnpm --filter website test:e2e`. Expect: that test FAILS.

- [x] **Step 8: Add the section** `## 4. Sync it with a server` above `## Where to go next`.

  | Holds                                                                                                                                                                                                                                                | Sources                                                                                                         |
  | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
  | `npm install @goodstate/sse-connector hono @hono/node-server`. `src/server.ts` and `src/start-server.ts` from `step-4`. `npx tsx src/start-server.ts` prints `Serving http://localhost:3001/sync`. `src/store.ts` from `step-4`.                     |                                                                                                                 |
  | A server is another replica with its own store on the same schema. There is no server package: it is two routes on the backend you have.                                                                                                             | Root README "Run a server". `goodstate-server` skill, mental model.                                             |
  | `GET` streams a `snapshot` and then an `entries` event per change. `POST` merges a pushed batch. The connector tags its requests with a `client` id, so the server doesn't send a client its own push back. A push arrives gzipped or as plain JSON. | Sse-connector README "Server endpoints".                                                                        |
  | An engine never retries by itself, which is why `store.ts` calls `retry()`.                                                                                                                                                                          | `goodstate-sync` skill, mental model and step 3.                                                                |
  | This server keeps its state in memory and has no authentication. It is for your machine. A restart empties it, and every client sends its state again when it reconnects.                                                                            | `examples/server` README. `goodstate-server` skill, steps 1 and 2. Sync-engine README, `connectorDidReconnect`. |
  | Try it: open the app in a second browser or a private window, so the two meet only through the server, and add a todo in each.                                                                                                                       |                                                                                                                 |

  Link "Server endpoints" in the sse-connector README, and the redis-connector and durable-object-connector READMEs, for a server that keeps its state. Describe only what the walk in Task 5 confirms.

- [x] **Step 9: Say where sample tests live** in `website/README.md`: a sample's tests sit next to it and run with `pnpm test` from the repository root.
- [x] **Step 10: Run** `pnpm --filter website test:e2e`. Expect: 4 passed. Run the global checks.
- [ ] **Step 11: Commit** with the message "Add server step to quick start".

### Task 3: The shared facts, and "How it works"

**Files:**

- Create: `website/src/snippets/whole-state.mdx`, `roots.mdx`, `how-values-merge.mdx`, `engines-attach-from-outside.mdx`, `engine-states.mdx`, `server-is-a-replica.mdx`
- Create: `website/src/components/replicas-diagram.astro`
- Create: `website/src/content/docs/start/how-it-works.mdx`
- Modify: `website/astro.config.ts`
- Modify: `website/README.md`
- Test: `website/e2e/start.spec.ts`

**Interfaces:**

- Consumes: the sidebar entry, `content` and the `test.describe` block from Task 1.
- Produces: the six snippets. A page imports one as `import HowValuesMerge from "../../../snippets/how-values-merge.mdx";` and renders `<HowValuesMerge />`. A snippet has no heading, no import and no link, because it lands on several pages and a heading inside it doesn't reach the page's table of contents.
- Produces: `replicas-diagram.astro`, a component without props that renders a `figure` whose image has the accessible name `Replicas and their links`.

- [x] **Step 1: Write the failing end-to-end tests.** In "lists the Start pages in the sidebar", expect `["Quick start", "How it works"]`. Add:

  ```ts
  test("explains how it works", async ({ page }) => {
  	await page.goto("/start/how-it-works/");

  	await expect(page.locator(content).getByRole("heading", { level: 2 })).toHaveText([
  		"Every replica holds the whole state",
  		"Roots",
  		"How values merge",
  		"Sync engines attach from outside",
  		"The sync engine's states",
  		"The server is a replica",
  		"Where to go next",
  	]);
  	await expect(page.locator(content).getByRole("link", { name: /playground/i })).toHaveAttribute(
  		"href",
  		"/#playground",
  	);
  });

  test("draws the replicas without overflowing a phone", async ({ page }) => {
  	await page.setViewportSize({ width: 375, height: 800 });
  	await page.goto("/start/how-it-works/");

  	const diagram = page.getByRole("img", { name: "Replicas and their links" });

  	await expect(diagram).toBeVisible();
  	expect((await diagram.boundingBox())?.width).toBeLessThanOrEqual(375);
  });
  ```

- [x] **Step 2: Run** `pnpm --filter website test:e2e`. Expect: the sidebar test and the two new tests FAIL.
- [x] **Step 3: Write the snippets.** Each is one to three short paragraphs, a list or a table.

  | Snippet                           | States                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Sources                                                                     |
  | --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
  | `whole-state.mdx`                 | A store is a replica: a copy of all the state in memory. It applies local edits, merges entries from other replicas, reports what changed, and does no I/O. Every tab, device and server runs its own, and they converge by merging.                                                                                                                                                                                                                                          | `goodstate` skill, mental model. `Store` JSDoc.                             |
  | `roots.mdx`                       | Each top-level property of the schema is a root. `encode`, `merge`, `onChange` and every connector work per root, and a change to a root sends that whole root to the other replicas. Independent parts of the state get their own roots.                                                                                                                                                                                                                                     | `goodstate` skill, mental model, step 1 and the last wrong pattern.         |
  | `how-values-merge.mdx`            | A single value keeps the later write, so two replicas that both set it end with one of the two. Objects merge field by field. Arrays merge as a union keyed by row: an added row appears everywhere, a removed row stays removed even when another replica edited it meanwhile, the order converges, and a moved row stays the same row. Rows are told apart by object identity, not by an `id` field. Merging the same entries twice, or in any order, gives the same state. | `goodstate` skill, "How replicas merge" and step 3. Store README.           |
  | `engines-attach-from-outside.mdx` | Persistence and sync are sync engines, each built from the store and one connector. The store never refers to them. Several engines share one store without knowing about each other, and need no order.                                                                                                                                                                                                                                                                      | `goodstate` and `goodstate-sync` skills, mental model. ADR-13, ADR-27.      |
  | `engine-states.mdx`               | The table of the five states and their meanings. An engine starts `idle` and never retries by itself: a failed attempt leaves it `disconnected` until `retry()`. Errors go only to `onError`.                                                                                                                                                                                                                                                                                 | `goodstate-sync` skill, mental model.                                       |
  | `server-is-a-replica.mdx`         | The server keeps one long-lived store on the clients' schema, merges every push into it and streams every change, so a client that connects later gets the merged state. There is no server package.                                                                                                                                                                                                                                                                          | `goodstate-server` skill, mental model. Root README "Run a server". ADR-22. |

- [x] **Step 4: Draw the diagram** in `website/src/components/replicas-diagram.astro`: a `figure` with an inline `svg` and a `figcaption`.
  - The `svg` has `role="img"` and `aria-labelledby` pointing at its `title`, "Replicas and their links". The `figcaption` reads "Fig. 1 — Replicas and their links", in sentence case, uppercased in CSS.
  - Nodes: "Replica · tab 1" and "Replica · tab 2" inside a group labeled "Browser · device 1", a cylinder "IndexedDB" in the same group, "Replica · server", and "Replica · tab" inside "Browser · device 2".
  - Links, each labeled with its transport: tab 1 and tab 2 by `BroadcastChannel`, each of them to the cylinder by `IndexedDB`, tab 2 to the server by `SSE`, and device 2's tab to the server by a dashed line labeled `SSE · down` with the status `◐ disconnected`. Its node keeps a normal outline: the link is down, the state is intact.
  - Strokes only, no fills, shadows or gradients. Replicas are stroked in `var(--gs-mars-orange)`, everything else in `var(--gs-bronze)`. Text uses `currentColor`, and labels use `var(--gs-font-mono)`, so the figure reads in both themes. The `svg` is `width: 100%; height: auto`.
  - Follow `docs/design/diagrams.md`, except its relay rule.
- [x] **Step 5: Write the page** `website/src/content/docs/start/how-it-works.mdx`, with `title: How it works` and a one-sentence `description`. An opening paragraph may use the page's one metaphor, the spacecraft that keeps flying without the ground, from the root README. Under it, a line that sends the reader to the playground at `/#playground` to cut a link and watch two replicas merge. Then the six `h2` sections of Step 1 in order, each holding its snippet, with the diagram under "Sync engines attach from outside". Close with `## Where to go next`, linking to the quick start.
- [x] **Step 6: Add the page to the sidebar:** `items: ["start/quick-start", "start/how-it-works"]`.
- [x] **Step 7: Say where shared facts live** in `website/README.md`: one fact per file in `src/snippets`, without headings, imported by the pages that state it.
- [x] **Step 8: Run** `pnpm --filter website build`, then `grep -c "disposed" website/dist/llms-full.txt`. Expect: `All internal links are valid.` and a count of at least 1, which shows that a snippet reached the file agents read.
- [x] **Step 9: Look at the figure** in both themes at 375 px and 1280 px wide (`pnpm --filter website dev`). Every label must be readable and nothing may overlap.
- [x] **Step 10: Run** `pnpm --filter website test:e2e`. Expect: 6 passed. Run the global checks.
- [ ] **Step 11: Commit** with the message "Add how it works page to website".

### Task 4: "Is it right for you"

**Files:**

- Create: `website/src/voice.test.ts`
- Create: `website/src/content/docs/start/is-it-right-for-you.mdx`
- Modify: `website/astro.config.ts`
- Modify: `website/src/content/docs/start/how-it-works.mdx`
- Test: `website/e2e/start.spec.ts`

**Interfaces:**

- Consumes: `how-values-merge.mdx` from Task 3, and the Vitest project from Task 2.
- Produces: `website/src/voice.test.ts`, which checks every `.mdx` file under `website/src/content/docs` and `website/src/snippets`, including pages of later chapters.

- [x] **Step 1: Write the phrase scan** `website/src/voice.test.ts`:

  ```ts
  import { globSync, readFileSync } from "node:fs";
  import { fileURLToPath } from "node:url";

  import { describe, expect, it } from "vitest";

  const root = fileURLToPath(new URL(".", import.meta.url));
  const pages = globSync(["content/docs/**/*.mdx", "snippets/**/*.mdx"], { cwd: root });

  /** Phrases no page may use: claims the code doesn't back, and words addressed to an agent. */
  const banned = [
  	/never loses? (any )?data/i,
  	/nothing is (ever )?lost/i,
  	/no data loss/i,
  	/blazing/i,
  	/tell the developer/i,
  	/training data/i,
  ];

  describe("voice", () => {
  	it("finds the pages", () => {
  		expect(pages).toContain("content/docs/index.mdx");
  	});

  	it.each(pages)("uses no banned phrase in %s", (page) => {
  		const text = readFileSync(`${root}${page}`, "utf8");

  		expect(banned.filter((phrase) => phrase.test(text))).toStrictEqual([]);
  	});
  });
  ```

- [x] **Step 2: Prove it.** Add the sentence `Goodstate never loses data.` to `website/src/snippets/roots.mdx` and run `pnpm exec vitest --run --project website`. Expect: `uses no banned phrase in snippets/roots.mdx` FAILS. Remove the sentence and run it again. Expect: every test passes. If a page from an earlier task fails, fix the page.
- [x] **Step 3: Write the failing end-to-end tests.** In the sidebar test, expect `["Quick start", "Is it right for you", "How it works"]`. Add:

  ```ts
  test("names every limit", async ({ page }) => {
  	await page.goto("/start/is-it-right-for-you/");

  	await expect(page.locator(content).getByRole("heading", { level: 3 })).toHaveText([
  		"Count concurrent increments",
  		"Merge text inside a string",
  		"Leave a property out",
  		"Rename, retype or remove a shipped property",
  		"Sync part of a store",
  		"Show different clients different parts of a store",
  		"Hold state that doesn't fit in memory",
  	]);
  });
  ```

  Run `pnpm --filter website test:e2e`. Expect: both FAIL.

- [x] **Step 4: Write the page** `website/src/content/docs/start/is-it-right-for-you.mdx`, with `title: Is it right for you` and a one-sentence `description`. It has three `h2` sections and a closing one.
  - `## What merges how` holds `<HowValuesMerge />`.
  - `## What it suits`: apps that keep working offline and merge when they reconnect, state shared between tabs and devices, a backend you already have (two routes), and adopting one package at a time. Sources: root README intro, "Quick start" and "Run a server".
  - `## What it can't do` holds the seven `h3` sections of Step 3. Each says what happens, why, and what to do instead or what kind of tool to pick. Name no other library.

    | Limit                                             | What happens, and why                                                                                                                                                                                                                                | Instead                                                                                                                                                                                              | Sources                                                                           |
    | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
    | Count concurrent increments                       | A number keeps the later write, so two replicas that each add 1 end 1 higher, not 2. There is no counter type.                                                                                                                                       | Add a row per event and count the rows, since a row added on any replica appears on all of them. That root grows with every event and is sent whole on each change, so this suits small counts only. | `goodstate` skill, wrong pattern "A counter".                                     |
    | Merge text inside a string                        | A string is a single value. Two replicas that edit one title end with one of the two titles.                                                                                                                                                         | For text that several people type into at once, pick a tool with a text CRDT.                                                                                                                        | `goodstate` skill, "How replicas merge".                                          |
    | Leave a property out                              | There is no optional, nullable, union, record, map, date or validation builder. Every property is required and starts at a default.                                                                                                                  | Write "no value" as the default, such as `""`, and dates as ISO strings.                                                                                                                             | `goodstate` skill, step 1 and wrong pattern "Inventing schema builders".          |
    | Rename, retype or remove a shipped property       | There are no migrations and none are planned. Old builds, the server and old backups keep the old name and type. Adding a property or an enumeration literal is safe.                                                                                | Keep the old property, mark it deprecated and add the new one beside it.                                                                                                                             | `goodstate-schema-changes` skill. Backup README "Importing".                      |
    | Sync part of a store                              | An engine syncs every root of its store, and a change sends its whole root.                                                                                                                                                                          | Keep roots small and independent. If clients must load only a slice, pick a tool with partial sync.                                                                                                  | `goodstate-react-setup` skill, mental model. `goodstate` skill, mental model.     |
    | Show different clients different parts of a store | The stream opens with a snapshot of every root, the sync routes sit behind the backend's authentication, and an engine syncs every root. So whoever may reach a store's sync routes receives all of it. Word it as that consequence and add nothing. | If readers must see different data, pick a tool with permissions per record.                                                                                                                         | `goodstate-server` skill, mental model and step 1. `goodstate-react-setup` skill. |
    | Hold state that doesn't fit in memory             | Every replica holds the whole state in memory, and a change encodes and sends its whole root again.                                                                                                                                                  | Keep in the store what the app works with, not everything it could ever load.                                                                                                                        | `goodstate` skill, mental model.                                                  |

  - `## Where to go next` links to the quick start and to "How it works".

- [x] **Step 5: Wire it in.** Sidebar: `items: ["start/quick-start", "start/is-it-right-for-you", "start/how-it-works"]`. In `how-it-works.mdx`, add a link to this page under "Where to go next".
- [x] **Step 6: Run** `pnpm --filter website test:e2e`. Expect: 7 passed. Run the global checks.
- [ ] **Step 7: Commit** with the message "Add is it right for you page to website".

### Task 5: "Introduction", and closing the chapter

**Files:**

- Create: `website/src/content/docs/start/introduction.mdx`
- Modify: `website/astro.config.ts`
- Modify: `website/src/content/docs/start/quick-start.mdx`, `how-it-works.mdx`, `is-it-right-for-you.mdx`
- Test: `website/e2e/start.spec.ts`

**Interfaces:**

- Consumes: the three pages, the sidebar entry and the test block from the earlier tasks.
- Produces: the finished chapter. Later chapters add their own sidebar groups after `Start` and replace the README links.

- [x] **Step 1: Write the failing end-to-end tests.** In the sidebar test, go to `/start/introduction/` and expect `["Introduction", "Quick start", "Is it right for you", "How it works"]`. Add:

  ```ts
  test("says what to install", async ({ page }) => {
  	await page.goto("/start/introduction/");

  	const install = page.locator(`${content} table`);

  	await expect(install).toContainText("@goodstate/store");
  	await expect(install).toContainText("@goodstate/indexdb-connector");
  	await expect(install).toContainText("@goodstate/sse-connector");
  	await expect(install).toContainText("@goodstate/backup");
  });
  ```

  Run `pnpm --filter website test:e2e`. Expect: both FAIL.

- [x] **Step 2: Write the page** `website/src/content/docs/start/introduction.mdx`, with `title: Introduction` and a one-sentence `description`.

  | Section               | Holds                                                                                                                                                                                 | Sources                                    |
  | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
  | Opening               | What Goodstate is, in two short paragraphs.                                                                                                                                           | Root README intro.                         |
  | `## The parts`        | One line each: the schema, the store, sync engines, connectors, React hooks.                                                                                                          | Root README. Each package's `description`. |
  | `## What to install`  | The table below. Each package name links to its README on GitHub.                                                                                                                     | Each package's README.                     |
  | `## See it running`   | The playground (`/#playground`) and the board at `https://example-react.goodstate.dev`, which works offline, syncs between tabs and merges edits from other devices through a server. | Root README "Examples".                    |
  | `## Coding agents`    | One sentence: Goodstate ships agent skills with its packages. Link `https://github.com/pchalupa/goodstate#agent-skills`.                                                              | Root README "Agent skills".                |
  | `## Where to go next` | The quick start, "Is it right for you" and "How it works".                                                                                                                            |                                            |

  | You want                          | Install                                                                                                               |
  | --------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
  | State in one tab                  | `@goodstate/store`, `@goodstate/schema`                                                                               |
  | To read and write it from React   | `@goodstate/react`                                                                                                    |
  | To keep it on the device          | `@goodstate/sync-engine` with `@goodstate/indexdb-connector`, or `@goodstate/local-storage-connector` for small state |
  | To share it between tabs          | `@goodstate/broadcast-connector`. `@goodstate/local-storage-connector` does this too.                                 |
  | To sync it with a server          | `@goodstate/sse-connector`, in the app and in the backend's two routes                                                |
  | To keep the server's state        | `@goodstate/redis-connector` or `@goodstate/durable-object-connector`                                                 |
  | To back it up and restore it      | `@goodstate/backup`                                                                                                   |
  | To inspect a store in development | `@goodstate/react-devtools`                                                                                           |

- [x] **Step 3: Wire it in.** Sidebar: `items: ["start/introduction", "start/quick-start", "start/is-it-right-for-you", "start/how-it-works"]`. Under "Where to go next" on the other three pages, link the pages that didn't exist when each was written.
- [x] **Step 4: Tell agents about the skills.** In the `plugins` of `website/astro.config.ts`, give `starlightLlmsTxt` this option:

  ```ts
  starlightLlmsTxt({
  	details:
  		"Coding agents: Goodstate ships agent skills with its packages. Install them with `npx skills add pchalupa/goodstate`, or link them from the installed packages, and read the `goodstate` skill before you write Goodstate code. These pages are written for people.",
  }),
  ```

  Run `pnpm --filter website build`, then `grep -c "npx skills add" website/dist/llms.txt` and `grep -c "createStore(schema)" website/dist/llms-full.txt`. Expect: 1, and at least 1.

- [x] **Step 5: Run** `pnpm --filter website test:e2e`. Expect: 8 passed. Run the global checks.
- [x] **Step 6: Walk the quick start** as a reader would, outside the repository.
  - Create a Vite React app with TypeScript. Install every public `@goodstate/*` package from `pnpm pack` tarballs with npm: each as a direct dependency on its `file:` tarball, with `overrides` mapping every `@goodstate/*` name to the same tarball, as `evaluation/skills/prompts.md` describes under "Starters".
  - Follow the built page from top to bottom, copying only what it shows.
  - Confirm each claim: `npx tsx src/store.ts` prints the todo, the list adds and toggles, a reload keeps the todos, a second tab receives a new todo, a private window receives it through the server, and after the server stops and starts again both windows hold the todos added meanwhile.
  - Where the page and the run disagree, change the page or the sample, never the claim's wording alone. Report what you ran and saw.
- [ ] **Step 7: Commit** with the message "Add introduction page to website". The pull request's description says that the "Quick start" button now opens `/start/quick-start/`, so the "Quick start clicked" action in PostHog has to be redefined on that address by the project's owner.

## Not in this chapter

- `llms-full.txt` opens with the playground's interface text from the landing page ("New itemAdd", "Cut link"). It did before this chapter, and the plugin's `exclude` option could drop that page. It is left alone here.
- The Examples page is chapter 2. Until it exists, Introduction links to the live board directly.
