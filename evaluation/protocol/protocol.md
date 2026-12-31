# Evaluation protocol

This protocol fixes what each scenario does, the values each session must show, and the criteria for rating the seven local-first principles. Every expectation is derived from the code and the ADRs, not from running the scenarios, and each one names its source; [Development history](#development-history) lists the two places where development data informed the text. The machine-readable copy of the expected values is [`expectations.ts`](expectations.ts).

The copy on `main` is always the current protocol and is edited in place. The `commit` in a run's `run.json` identifies the protocol it ran under, together with the expected values and the harness that applied them. Every `functional` record also copies its scenario's expected values, so a later edit can't change what an old run is judged against. A run from a dirty tree doesn't identify its protocol exactly, which is one reason it can't be cited. A run is cited only from a clean working tree on `main`.

The scenario numbers follow the [evaluation design](../../docs/superpowers/specs/2026-12-16-thesis-evaluation-design.md). Some of its numbers are unused here:

- Merged into another scenario: 1 is part of 2a, 2b of 8, 10a of 10, 11 of 11b, and 15d of 15a.
- Dropped: 12 from the design, and 14d because the clock advances on receive, so B's first edit already wins and 14d would repeat 14b (see [Clock skew](#clock-skew)).

## Contents

- [Decisions](#decisions)
- [Rules](#rules)
- [Settings](#settings)
- [Scenarios](#scenarios)
- [Derivations](#derivations): clock skew, the 30 s stall, the unknown status value
- [Principles](#principles)
- [Development history](#development-history)

## Decisions

Petr decided the five open points on 2026-12-17:

1. **Responsiveness thresholds.** Kept: Nielsen's limits, 0.1 s for local response, 1 s for flow, 10 s for attention.
2. **Collaboration and 14a.** The lost update in 14a (concurrent edits with a fast clock) caps collaboration at "partly meets", even though it is last-writer-wins on physical clocks working as designed. See [Principles](#principles).
3. **Late arrivals.** A timing sample that exceeds the 10 s missing timeout stays missing in the statistics, and its arrival time is also recorded as supplementary data (`lateArrivalMs` in the timing record). See [Timing method](#timing-method).
4. **Scenario-specific choices.** Kept: in 15c the verdict is `shownWithDefaultEstimate`, because the schema has no optional form and the field reads 0; in 11a, device C signs up a local account, because it can't sign in without the server.
5. **The lost window of 14a–14c.** Agreed: for 14a–14c it is the time until the edit a user expects to win shows on both devices, capped at the 15 s settle timeout (see [Lost window](#lost-window)), and 14a is `"over-cap"` by design.

## Rules

**Sessions.** `A` and `B` are two devices, each a separate browser context with its own storage and its own shaping proxy to the sync server. `A2` is a second tab in A's context. `C` is a third device. `server` is the evaluation's sync server store (`example-server` over `@hono/node-server`, in the Playwright worker process). Unless a scenario says otherwise, every device is signed in to the same account and runs the current build at `http://localhost:3100`. Scenario 11 uses `http://localhost:3102` (current build, another origin), and scenario 15 uses `http://localhost:3101` (the next build).

**Starting state.** Unless a scenario says otherwise, it starts from a board named `Evaluation` with one ticket, `Fix the sign-in error`, in _Backlog_ with _Medium_ priority. A creates it, and the scenario waits until B shows it before the first step. A scenario may create it through the UI or through the store hook (`window.goodstate`). The timing, stall and payload scenarios use boards seeded with `seedBoard` instead.

**What is checked.** Each session's expected value lists the fields the scenario reads with `device.state(...)` (or from the server store), and in `cards` what the board renders. `cards` lists the starting ticket's visible cards, one entry per card, as the accessibility tree exposes them: a card is a link whose name starts with the ticket's title, and a card that an open modal hides from assistive technology doesn't count. `column` is the name of the column region that holds the card, and `priority` is the part after `Priority: ` in the name of the card's priority icon, both as the English UI shows them. Every listed field must equal the expected value. Fields not listed are not checked. `ticket: null` means the ticket is absent. A list of tickets is compared as a set: same tickets, each exactly once, in any order. `cards` is compared as a list: the same number of cards, each with the listed fields.

**Outcomes.** A functional record is `pass` when every verdict passes, `fail` when any verdict fails, and `error` when the scenario couldn't run (a precondition failed, the harness threw, or a step timed out before the checks). A test never catches its own failure. Each failure is reported with an attribution to Goodstate, the Kanban application, the browser, or the need to coordinate shared state.

**Settle timeout.** After the last step, a scenario waits until every session shows its expected values, for at most 15 s, and then reads the observed values once. Scenario 7 waits for at most 45 s, because the app's reconnect backoff can reach 30 s (`examples/react/src/modules/sync/reconnect-with-backoff.ts`, `maxDelay = 30_000`). Timing samples use the 10 s missing timeout instead.

**Clock hygiene.** All stores in one JavaScript realm share one clock, and `Time.receive` moves it forward to any remote timestamp, never back (ADR-21; `packages/time/src/global-time.ts`, `GlobalTime.receive`). The sync server and `seedBoard` run in the Playwright worker process. After a scenario-14 case, that process's clock can be up to an hour ahead. A fresh server store mints no timestamps (its root is stamped with `Time.epoch()`), so only state the runner mints afterwards carries the skew: boards from `seedBoard` and edits through `remote.store.mutate`. Devices that receive such a timestamp adopt it, and their concurrent edits are then ordered by counter and replica id instead of by real time, which would invalidate the expectations of 5a, 5b and 14. A starting state created through a device's UI or store hook isn't affected. Therefore:

- Scenario 14 runs after every other browser scenario, in its own `playwright test` invocation, and each 14 case runs in a fresh worker process or mints no timestamps in the runner process.
- Before its first step, every functional, timing and skew scenario checks the runner's clock directly: `Time.now().getTime() - Date.now()` in the runner process must be at most 1,000 ms. If it isn't, the record's outcome is `error` with the message `runner clock ahead`.

**Results.** Only real evaluation runs write to `evaluation/results/`. Development and smoke runs set `EVALUATION_RESULTS_ROOT=.dev-results` (relative to `evaluation/`). The run is clean only if the working tree is unchanged outside `evaluation/results/`, which `run.json` excludes from its clean check. Every evaluation run gets a [run-log](run-log.md) entry, including failed and discarded runs.

**Run order.** A full evaluation runs in this order. Scenario 14 is last and separate (see Clock hygiene).

```mermaid
flowchart TD
	build["pnpm build:apps<br/>current and next builds"] --> evaluate["pnpm evaluate<br/>scenarios 2a–13, 15, payload"]
	evaluate --> skew["pnpm evaluate:skew<br/>scenario 14, one process per case"]
	skew --> convergence["pnpm evaluate:convergence<br/>scenario 16"]
	convergence --> summarize["pnpm summarize<br/>on the convergence run folder"]
	summarize --> log["Run-log entry for every run"]
```

## Settings

### Test setup

Each device is a separate Chromium context with its own IndexedDB. Its sync traffic is routed (`context.route`) to its own shaping proxy, and every proxy forwards to one sync server, a merging replica (ADR-22) in the runner process. The runner drives the pages, reads their state through the store hook, and writes the results.

```mermaid
flowchart LR
	subgraph deviceA["CHROMIUM · DEVICE A"]
		pageA["Replica · board<br/>current build :3100"]
		idbA[("IndexedDB")]
	end

	subgraph deviceB["CHROMIUM · DEVICE B"]
		pageB["Replica · board<br/>:3100, or next build :3101"]
		idbB[("IndexedDB")]
	end

	subgraph runner["NODE.JS · PLAYWRIGHT RUNNER"]
		proxyA{{"Shaping proxy A<br/>delay · bandwidth · stall · drop"}}
		proxyB{{"Shaping proxy B<br/>delay · bandwidth · stall · drop"}}
		server["Replica · sync server<br/>example-server, merges"]
		harness["Scenario specs and harness"]
		results[("run.json · records.jsonl<br/>report.json · summary.md")]
	end

	pageA <-->|IndexDbSync| idbA
	pageB <-->|IndexDbSync| idbB
	pageA <-->|"SSE + POST"| proxyA
	pageB <-->|"SSE + POST"| proxyB
	proxyA <-->|TCP| server
	proxyB <-->|TCP| server
	harness -.->|"drives, reads state"| pageA
	harness -.->|"drives, reads state"| pageB
	harness -.->|writes| results

	classDef replica fill:transparent,stroke:#D9621E,stroke-width:2px
	classDef relay fill:transparent,stroke:#B48A55,stroke-width:2px
	classDef store fill:transparent,stroke:#B48A55,stroke-width:1px
	class pageA,pageB,server replica
	class proxyA,proxyB relay
	class idbA,idbB,results store
	style deviceA fill:transparent,stroke:#B48A55,stroke-width:1px
	style deviceB fill:transparent,stroke:#B48A55,stroke-width:1px
	style runner fill:transparent,stroke:#B48A55,stroke-width:1px
```

### Builds and browser

- Production builds (`vite build`) of `examples/react`, served with `vite preview`: the current build at ports 3100 and 3102, and the next build (scenario 15) at port 3101. Never the Vite dev server.
- Full Chromium through Playwright's `chromium` channel, not `chromium-headless-shell`, with service workers allowed.
- One worker, no parallel tests (`workers: 1`, `fullyParallel: false`).

### Network profiles

Copied from [`harness/network/profiles.ts`](../harness/network/profiles.ts). The shaped values come from Lighthouse's throttling constants at a pinned version: <https://raw.githubusercontent.com/GoogleChrome/lighthouse/v12.0.0/core/config/constants.js> (Lighthouse v12.0.0).

| Profile      | Preset RTT | One-way delay per direction | Download     | Upload      |
| ------------ | ---------- | --------------------------- | ------------ | ----------- |
| `loopback`   | none       | 0 ms                        | unlimited    | unlimited   |
| `dense-4g`   | 40 ms      | 20 ms                       | 10,240 Kbps  | 10,240 Kbps |
| `slow-4g`    | 150 ms     | 75 ms                       | 1,638.4 Kbps | 750 Kbps    |
| `regular-3g` | 300 ms     | 150 ms                      | 700 Kbps     | 700 Kbps    |

- **Unit.** 1 Kbps = 1,024 bit/s, Lighthouse's convention.
- **Delay.** The proxy applies RTT/2 as one-way delay in each direction.
- **Upload choices.** Lighthouse's `desktopDense4G` leaves upload unset (`0`) and its simulation applies `throughputKbps` in both directions, so `dense-4g` is symmetric at 10,240 Kbps. For `slow-4g`, the upload is the base 750 Kbps that Lighthouse multiplies by the 0.9 DevTools factor, used the same way as the unadjusted 1.6 × 1,024 download. `regular-3g` uses 700 Kbps in both directions.
- **Shaping.** Each device's proxy charges transmission time on every chunk, including on an idle link, and never releases a chunk early. It releases late by a median of about 0.6 ms and at most about 1.6 ms, so a profile round trip runs about 1–2 ms over its ideal value.
- **No backpressure.** The proxy accepts data as fast as the sender writes it, so a sender-side "sent" moment understates the delay. Only receiver-side times are reported.
- **Stalls and drops.** A stall holds forwarding in both directions without closing sockets. New connections are still accepted during a stall, but their data is held. A drop destroys the sockets. Going offline is emulated with `context.setOffline` plus a drop at the proxy, because offline emulation doesn't end an open event stream.

### Trial counts and board sizes

- Timing trials: for scenarios 4 and 4a, 100 per direction × profile at 10 tickets and 30 at 1,000 tickets; for 4b, 100 per variant at 10 tickets and 30 at 1,000 tickets; 10 per stall length (5 s and 30 s) for scenario 13.
- Board sizes: 10 and 1,000 for timing; 10, 100, 1,000 and 10,000 for payload size.
- Missing-update timeout: 10 s. Missing updates are recorded, never dropped.
- Profiles run in a randomized order, shuffled with a recorded seed.
- **Functional matrix.** Scenarios 3 and 5–9 run once under each profile. Scenarios 2a, 10, 11a, 11b, 11c, 14 and 15 run unshaped.

### Timing method

- **Start.** A capture-phase `pointerup` listener on the select option that commits the change records `performance.now()` in the sender's page. It is armed after the dropdown is open (`chooseTimed`), so the opening click is not the start. The option's box is read until it is stable, and the option is then committed with raw mouse input (`page.mouse.click` at its centre), which sends input events and evaluates nothing in the page.
- **End.** A `MutationObserver` on the ticket card (at most 500 descendants, `attributeFilter: ["aria-label"]` plus `childList` and `characterData`) records `performance.now()` when the card shows the new value. The next `requestAnimationFrame` is recorded as an upper bound on "visible". The DOM update precedes the paint.
- **Load end (4b).** The start is the Node runner's `performance.now()` just before `page.goto` (from `about:blank`, `waitUntil: "commit"`). An init script (`harness/timing/load-probe.ts`) observes the whole document from its start (`subtree`, `childList`, `characterData`) and records `performance.now()` when an `h1` shows exactly the board name, then the next frame. At that moment it also counts the cards. A sample whose navigation didn't commit within 10 s or wasn't served by the service worker, or whose card count isn't the board size, is written as `missing` with an `invalid` reason and flagged in the summary.
- **Nothing is evaluated in a measured page during the interval.** Each probe logs a console sentinel after its frame mark, and the runner waits for that message (`page.waitForEvent("console")`) instead of polling the page. It reads the marks once afterwards. The cost that stays inside the interval is disclosed here:
  - the probes themselves: the card observer is bounded at 500 descendants, and in 4b the document-wide observer's callbacks before the end mark stayed below the page timer's resolution of about 0.1 ms per load in the development smoke run (most loads read 0).
  - Playwright's per-document setup (its utility world and the init scripts that define the probes), which every load in 4b runs in the same way.
  - Playwright's request interception (`context.route`), which hands each sync request to the runner to redirect it to the device's proxy (and answers the CORS preflight itself). This adds a short round trip through the runner process to every push and stream in every profile; these round trips are expected to be sub-millisecond on loopback but were not measured separately; the development smoke run's protocol log shows no `Runtime.*` calls in the timed interval.
- **Tracing.** Timing specs run with trace snapshots and screenshots off. With snapshots on, Playwright captures a DOM snapshot around every page call, which took about 10 ms of main-thread time per call on a 1,000-ticket board.
- **Clock.** Each page's offset to the Node runner's `performance.now()` is estimated NTP-style (RFC 5905 §8) per page and per document, and again after any navigation. The exchange with the smallest round trip is kept, and half its round trip is the error bound (`harness/timing/clock-sync.ts`). This deliberately deviates from the design's wording, which records the round trip itself as the error bound: with the offset taken at the midpoint of the exchange, the true offset lies within half the round trip of the estimate (RFC 5905 §8), so the full round trip would double the bound without reason. Offsets are estimated at the start and end of each batch, and the difference is the drift.
- **Late arrivals.** A sample that arrives after the 10 s missing timeout stays `missing` and is left out of the statistics. Its arrival time is still recorded as `lateArrivalMs` (from the start mark to the receiver's end mark, on the Node clock) when the update lands before the trial's landing bound, and is `null` otherwise. The summary reports, per series, how many late arrivals there were and their median and maximum, as supplementary data. This applies to scenarios 4 and 4a; a 4b load over 10 s is recorded as invalid, not as a late arrival.
- **Clock limit.** A batch whose error bound or absolute drift exceeds 2 ms is flagged in the summary, not averaged in silently.
- **Between trials.** Each trial starts only after the previous update has reached both sessions or has been recorded as missing, and both proxies have been quiet (`waitForQuiet`). After a missing sample, the next trial waits until both sessions agree on the priority and both proxies are quiet; that wait is not a sample. This keeps an update from queueing behind the previous trial's echo.

One trial of scenario 4, from A to B. Nothing is evaluated in either page between the click and the sentinel.

```mermaid
sequenceDiagram
	participant R as Runner (Node clock)
	participant A as Page A
	participant S as Proxies and server
	participant B as Page B
	R->>A: estimate offset A (NTP-style)
	R->>B: estimate offset B (NTP-style)
	R->>B: armEnd on the ticket card
	R->>A: open the dropdown, armStart
	R->>A: mouse click on the option
	Note over A: start = pointerup
	A->>S: POST /sync
	S->>B: SSE entries frame
	Note over B: end = card shows the new value<br/>frameEnd = next animation frame
	B-->>R: console sentinel
	R->>A: read marks once
	R->>B: read marks once
	Note over R: latency = (end − offset B) − (start − offset A)<br/>missing if not shown within 10 s
```

### Statistics

Report the median (p50) and the 95th percentile (p95) separately for each series: scenario, direction, profile and board size. Order the arrivals within the 10 s timeout by delay. For an even count, the median averages the two middle values. p95 is the value at rank ⌈0.95 n⌉, counting from one: the 29th of 30 or the 95th of 100. For each stall length, report both delays this way; with ten arrivals, p95 is the maximum. Keep n and the missing count next to the statistics, with the late arrivals among the missing ones as supplementary data. With no arrivals, report no estimate. Minimum, maximum and nearest-rank p90 are supplementary statistics in the summary, and every raw record is kept. Compare unrounded values to the limits.

## Scenarios

Each scenario lists its setup, steps, expected values per session with their sources, and the named verdicts. The values are in [`expectations.ts`](expectations.ts) under the scenario id.

### Scenario 2a: Edit offline and reopen in a new tab

- **Setup.** Starting state. Unshaped. The page has been controlled by the service worker since the first visit.
- **Steps.** A goes offline. A drags the ticket to _In progress_, then changes its priority to _High_ and closes the ticket dialog. Wait until the IndexedDB write of the status has completed. Close the page, open a new page in the same context, and navigate to the board.
- **Expected.**
  - A after the move: ticket `Fix the sign-in error`, status `in-progress`; one card, in _In progress_.
  - A after the priority edit: priority `high`; one card, with priority _High_.
  - A after reopening: `appLoaded` true (the navigation response has `fromServiceWorker()` true); ticket status `in-progress`; one card, in _In progress_.
- **Source.**
  - Edits are local writes: `Store.mutate` commits synchronously and the sync engines are attached from outside the store (ADR-13). A drag calls `moveTicket` (`examples/react/src/features/board/board-columns.ts`) inside `mutate`, which sets `status` on the draft.
  - `vite-plugin-pwa` with `registerType: "autoUpdate"` (`examples/react/vite.config.ts`) generates a Workbox service worker that precaches the build and serves `index.html` for navigations. `IndexDbConnector` in a `SyncEngine` (`examples/react/src/store.ts`) persists every change and merges the stored roots on load. The signed-in user is a cookie that lives for 365 days (`examples/react/src/features/authentication/session.ts`).
  - Each column is a `section` named after its status (`examples/react/src/features/board/components/column/index.tsx`), and the card's priority icon is named `Priority: <priority>` (`examples/react/src/features/board/components/ticket-card/index.tsx`). The ticket dialog is modal, so the board behind it is hidden from assistive technology until it closes.
- **Verdicts.** `movedOffline` (status and the card's column after the move), `acceptsFurtherEdit` (priority and the card's priority after the priority edit), `appLoaded`, `editRestored` (status and the card's column after reopening).

### Scenario 3: Status and priority after reconnecting

- **Setup.** Starting state. Each profile.
- **Steps.** A goes offline and changes the status to _In progress_. B changes the priority to _High_. A comes back online, without reloading either page.
- **Expected.** A and B: ticket `Fix the sign-in error`, status `in-progress`, priority `high`; one card, in _In progress_, with priority _High_.
- **Source.** Each ticket field is its own `LWWRegister` inside a `GMap`, and a merge combines the fields one by one (ADR-35; `packages/entities/src/kinds/g-map.ts`, `lww-register.ts`). The `online` event calls `remote.reconnect()` (`examples/react/src/store.ts`), and a (re)connected engine pushes its full state (ADR-36; `SyncEngine` `sessionDidConnect`). The server merges and forwards (ADR-22). The card is read as in scenario 2a.
- **Verdicts.** `statusOnA`, `statusOnB`, `priorityOnA`, `priorityOnB`. Each status verdict also needs the card's column, and each priority verdict the card's priority.

```mermaid
sequenceDiagram
	participant A as Device A
	participant S as Sync server
	participant B as Device B
	Note over A,B: Fix the sign-in error · Backlog · Medium
	Note over A: goes offline
	A->>A: status = in-progress (local write)
	B->>S: priority = high
	Note over A: back online, no reload
	A->>S: push full state
	S->>B: status = in-progress
	S->>A: priority = high
	Note over A,B: expected on both: in-progress · high
```

### Scenario 4: Update delay between devices

- **Setup.** A board seeded with `seedBoard` at each board size (10 and 1,000 tickets), opened on A and B. Each profile, in shuffled order. The timed ticket starts at _High_ or _Low_, and the harness asserts the starting priority before every trial.
- **Steps.** Alternate directions `A->B` and `B->A`. The sender toggles the priority between _High_ and _Low_ with `chooseTimed`. The receiver's end mark fires when its card's label shows the new priority.
- **Expected.**
  - Every update arrives within the 10 s timeout, at both board sizes and under every profile.
  - The delay is at least the round trip plus the time to send the edit's compressed push up from the sender and its compressed `entries` event down to the receiver: L = RTT + W_up·8/up + W_down·8/down, where W is the bytes on the wire of one priority edit, measured by the payload scenario. In the development payload run `evaluation/.dev-results/2026-12-17T16-13-46.250Z-1588cf9/` (not reportable), W_up is 2,172 B and W_down 263 B at 10 tickets, and 105,712 B and 109,444 B at 1,000 tickets. W_down is small at 10 tickets because the stream's gzip refers back to earlier events within its 32 KB window.

    | Board | `loopback`      | `dense-4g` | `slow-4g` | `regular-3g` |
    | ----- | --------------- | ---------- | --------- | ------------ |
    | 10    | processing only | ≈ 42 ms    | ≈ 174 ms  | ≈ 327 ms     |
    | 1,000 | processing only | ≈ 204 ms   | ≈ 1.8 s   | ≈ 2.7 s      |

  - The bound leaves out processing that grows with the board: encoding, compressing and decoding the whole root on both pages and on the server, and merging it.
  - For each direction and profile, the median delay is higher at 1,000 tickets than at 10. Both medians and p95 values are reported.

- **Source.** One edit sends the whole encoded `boards` root (ADR-36, "The unit we send is a whole root"; `Store` `commit` encodes each changed root entity), compressed with gzip in both directions (ADR-42 "Compress sync traffic"; `packages/sse-connector/src/sse-connector.ts`, `examples/server/src/server.ts`). Each `LWWRegister` encodes its timestamp as `<ISO time>+<counter>+<replica>` (ADR-09). The server merges the root and streams its own encoding of it to every link but the pushing client's (`client` query parameter; ADR-22). The receiving device pushes its merged state back (the sync engine pushes every replica change, including a merge), which is why trials wait for quiet proxies.
- **Verdicts.** None; timing records only.

### Scenario 4a: Local response

- **Setup.** The same trials as scenario 4.
- **Steps.** The sender's own card is observed as well, from the same start mark.
- **Expected.** Nothing is missing. The local write and the card update complete without waiting for the server; scenario 2a checks this directly with the offline move and priority edit. 4a reports how the local p50 and p95 vary across profiles and board sizes. These comparisons neither establish statistical independence nor identify the cause of a difference. No absolute value is predicted.
- **Source.** Network time can't block the local render: the push is a `fetch` that nothing on screen waits for. Encoding the root can precede the render on the main thread, though. The sync engines subscribe to the store in `examples/react/src/store.ts`, set up at module load, before React subscribes, and the outbox drains in a microtask (`packages/sync-engine/src/outbox.ts`, `flush`) that encodes and `JSON.stringify`s the whole changed root. So 4a on large boards may include encoding the root (about 1.5 MB at 1,000 tickets), which doesn't depend on the profile.
- **Verdicts.** None; timing records only.

### Scenario 4b: Load time

- **Setup.** A board seeded at 10 and 1,000 tickets, loaded once on A so the service worker is installed and IndexedDB holds the board.
- **Steps.** 100 trials per variant at 10 tickets and 30 at 1,000 tickets, of navigation to the rendered board (start: Node time of `page.goto`; end: the board heading appears):
  - `load-warm`: offline, with the worker running;
  - `load-cold`: offline, after CDP `ServiceWorker.stopAllWorkers`;
  - `load-online`: online.

- **Expected.** Nothing is missing. `load-online` is about the same as `load-warm`, because the active service worker serves the app shell from its precache in both cases, and the board is restored from IndexedDB without waiting for the server. `load-cold` is slower than `load-warm` by the worker's start-up time. Both offline variants are slower on 1,000 tickets than on 10, because the whole `boards` root is read from IndexedDB, decoded and merged before the board's name and cards render in one commit.
- **Source.** `vite-plugin-pwa` precache and navigation route (`examples/react/vite.config.ts`); `IndexDbConnector` stores one entry per root and hands every stored root to the store in one batch on open (`packages/indexdb-connector/src/index-db-connector.ts`, `open`); the board heading comes from the same `boards` root as the tickets (`examples/react/src/features/board/components/board/index.tsx`).
- **Verdicts.** None; timing records only.

### Scenario 5a: Concurrent renames

- **Setup.** Starting state. Each profile.
- **Steps.** A goes offline. B renames the ticket to `Renamed on B`. At least 1 s later, A renames it to `Renamed on A`. A comes back online.
- **Expected.** A and B: title `Renamed on A`. The winning edit is A's, because it carries the greater timestamp.
- **Source.** Both pages read the same machine clock, and neither clock is ahead of real time (see Clock hygiene), so the edit made later in real time has the later physical time. `Time.compare` orders by physical time first (ADR-09; `packages/time/src/time.ts`), and `LWWRegister.merge` keeps the later write (`packages/entities/src/kinds/lww-register.ts`). The 1 s gap rules out a tie in the physical time.
- **Verdicts.** `greaterTimestampWins` on A and B.

### Scenario 5b: Concurrent moves

- **Setup.** Starting state. Each profile.
- **Steps.** A goes offline and drags the ticket to _To do_. At least 1 s later, B drags it to _Done_. A comes back online.
- **Expected.** A and B: status `done`, and the card appears in exactly one column (the _Done_ column) on each device. B's edit wins.
- **Source.** As 5a for the status register. The ticket is one row of the `tickets` `RGA`, keyed by its row key, so concurrent moves change its position but can't duplicate it (ADR-36, "Order and move list rows with RGA positions"; `packages/entities/src/kinds/rga.ts`). `moveTicket` reinserts the same draft object, so the row keeps its identity.
- **Verdicts.** `greaterTimestampWins`, `exactlyOneColumn` on A and B.

### Scenario 6: Delete against an offline edit

- **Setup.** Starting state. Each profile.
- **Steps.** B goes offline and changes the priority to _High_. A deletes the ticket. B comes back online.
- **Expected.** A and B: the ticket is absent (`ticket: null`). The board is still there.
- **Source.** Removing a row adds its key to the list's tombstones, and a tombstone wins over a concurrent edit and over a merge from a replica that still has the row (ADR-19; `RGA.merge`). The app deletes by assigning a filtered `tickets` list (`edit-ticket-dialog.tsx`), which tombstones the dropped row.
- **Verdicts.** `deletedOnA`, `deletedOnB`.

### Scenario 7: Repeated disconnects

- **Setup.** Starting state. Each profile. The pattern's seed is recorded in the record header.
- **Steps.** 10 cycles. In each, A's sync is cut at the proxy with the sync route aborted (`setSyncing(false)`) for a random 0.5–5 s, then restored for a random 0.5–5 s. During each cycle, each side creates 2 tickets titled `<side>-<cycle>-<edit>`, for example `A-3-1`. After the last cycle, wait for the settle timeout (45 s).
- **Expected.** A and B: each of the 40 titles `A-1-1` … `A-10-2` and `B-1-1` … `B-10-2` appears exactly once, next to the starting ticket.
- **Source.** Each new ticket gets a fresh UUID (`new-ticket-dialog.tsx`), and rows are keyed, so a merge can't duplicate one (ADR-36). Edits made while cut off stay in the store. The outbox keeps a failed batch (`outbox.ts`), and a reconnect pushes the full state (ADR-36; `SyncEngine` `sessionDidConnect` and `connectorDidReconnect`). Reconnects come from the browser's own `EventSource` retry and from `reconnectWithBackoff` (delays up to 30 s).
- **Verdicts.** `everyEditExactlyOnce` on A and B.

### Scenario 8: Offline edit across a browser restart

- **Setup.** Starting state, with A on a persistent device (`launchPersistentContext` on its own user data directory). Each profile.
- **Steps.** A goes offline and moves the ticket to _Done_. Wait until the IndexedDB write has completed. A `restart()`s while offline and navigates to the board. Then A comes back online.
- **Expected.** A after the restart, still offline: `appLoaded` true (the navigation response has `fromServiceWorker()` true); ticket status `done`; one card, in _Done_. A and B after A is back online: status `done`; one card, in _Done_.
- **Source.** As 2a for the service worker, IndexedDB and the card. The service worker registration, IndexedDB and cookies live in the user data directory, so they survive the restart. On start the app connects (`remote.connect()` in `examples/react/src/store.ts`), the `online` event triggers `remote.reconnect()`, and a connected engine pushes the full state, including what it loaded from IndexedDB (ADR-36).
- **Verdicts.** `appLoaded`, `editRestored` (status and the card's column after the restart), `editReachedB` (status and the card's column on A and B).

### Scenario 9: Two tabs of one device

- **Setup.** Starting state, with a second page `A2` in A's context. Each profile.
- **Steps.** Tab A changes the status to _In progress_ while tab A2 changes the priority to _High_.
- **Expected.** A, A2 and B: status `in-progress`, priority `high`.
- **Source.** Each tab has its own store and its own clock and replica id (ADR-21: one clock per realm). The tabs exchange state over `BroadcastConnector` and each reaches the server over its own `SseConnector` (`examples/react/src/store.ts`). Different fields merge independently (ADR-35).
- **Verdicts.** `statusOnA`, `priorityOnA`, `statusOnA2`, `priorityOnA2`, `statusOnB`, `priorityOnB`.

### Scenario 10: Export with an unsynchronized edit

- **Setup.** Starting state. Unshaped.
- **Steps.** A goes offline and renames the ticket to `Edited offline before export`. A exports from the profile page (_Export copy_). Guard: A is offline at the export and the server doesn't hold the new title yet (otherwise the scenario is an `error`). The file is then read twice: decoded in Node with `new Store(schema).merge(content)`, and parsed with `JSON.parse` only, with no Goodstate imports.
- **Expected.**
  - Decoded: the ticket with title `Edited offline before export`, status `backlog`, priority `medium`.
  - Parsed without Goodstate: the board name `Evaluation` and the ticket's title, status and priority are plain JSON strings at these paths:
    - board name: `content.boards.data[*].data.name.data`
    - title: `content.boards.data[*].data.tickets.data[*].data.title.data`
    - status and priority: the same path ending in `status.data` and `priority.data`

    The `schema` key describes every field as JSON Schema 2020-12 with titles and descriptions. Interpreting these parts needs Goodstate's rules: `metadata.timestamp` on every register (which concurrent value wins), `metadata.tombstones` on every list (removed rows), and `metadata.positions` on every list (row order anchors). A list's `data` holds only its live rows.

- **Source.** `Backup.export` writes `store.encode().data` of the local store, whether or not it has synced (ADR-42; `packages/backup/src/backup.ts`). The file layout and `content` as the sync encoding: ADR-42. Encodings: `LWWRegister.encode`, `GMap.encode`, `RGA.encode` in `packages/entities/src/kinds/`.
- **Verdicts.** `exportContainsEdit`, `readableWithoutGoodstate`. The record's `observed` lists the values found and `observed.needsGoodstate` the paths that need Goodstate's rules.

### Scenario 11a: Import without a server

- **Setup.** C at `http://localhost:3102`, persistent, with sync blocked from its first navigation (`setSyncing(false)`). C can't fetch the shared account without the server, so it signs up a local one. A has the starting state and exports.
- **Steps.** C imports the file. C renames the ticket to `Edited without a server`. C `restart()`s and opens the board, still without sync.
- **Expected.** C after the import: the board `Evaluation` with `Fix the sign-in error` in `backlog`, `medium`. After the edit and after the restart: title `Edited without a server`, and exactly one ticket (the checks read the ticket count after the edit and after the restart).
- **Source.** `Backup.import` merges the file's content into the store (ADR-42), and IndexedDB persists it across the restart (as in 8). Nothing in the import or the edit path needs the server.
- **Verdicts.** `complete`, `editable`, `survivesRestart`.

### Scenario 11b: An import merges

- **Setup.** Unshaped. A signs up the account, C at `http://localhost:3102` signs in to it first, so it holds the account but no board, and its sync is then blocked (`setSyncing(false)`). Precondition: C's store holds no board before the import (otherwise the scenario is an `error`). A creates the starting state and B shows it.
- **Steps.**
  1. A goes offline and creates a ticket `Only in the export` (_Backlog_, _Low_). A exports and stays offline.
  2. B renames `Fix the sign-in error` to `Renamed on B after export` and sets its priority to _High_.
  3. C imports the export (_Import copy_). C is checked while still not syncing. Sync is unblocked (`setSyncing(true)`) and C reloads. Check B and C.
  4. A comes back online. Check A.
- **Expected.**
  - C after the import, before syncing: the board `Evaluation` with exactly the export's two tickets, `Fix the sign-in error` (`backlog`, `medium`) and `Only in the export` (`backlog`, `low`).
  - B and C before A reconnects, and A after: exactly two tickets, `Renamed on B after export` (`backlog`, `high`) and `Only in the export` (`backlog`, `low`), each id once, and the server holds the same two ids.
- **Source.** `Backup.import` merges the file's content into the store, so the newer edit wins per field (ADR-42, "`import` merges the file into the store, so for each value the newer edit wins"). The rows keep their keys, so the push from C merges into the same rows on the server (ADR-36, ADR-22). B's rename and priority change are newer than the export's values. The ticket that exists only in the export reaches B through C, since A is offline.
- **Verdicts.** `dataAppears`, `newerEditsWin`, `nothingLost`, `noDuplicates`.

### Scenario 11c: An import doesn't undo a deletion

- **Setup.** Starting state, A and B both showing the ticket. Unshaped.
- **Steps.**
  1. A exports from the profile page (_Export copy_) while online. The file is decoded in Node with `new Store(schema).merge(content)`.
  2. A deletes `Fix the sign-in error` from the board. Guard: within the settle timeout, B and the server no longer hold the ticket (otherwise the scenario is an `error`, because the deletion never synchronized).
  3. A imports the file from step 1 (_Import copy_) and the app confirms the merge. A is read right after the import. Then A, B and the server settle.
- **Expected.**
  - The decoded export holds `Fix the sign-in error` in `backlog` with `medium` priority.
  - A right after the import, and A after settling: the board `Evaluation` is still there and the ticket is absent (`ticket: null`).
  - B and the server after settling: the ticket is absent.
- **Source.** `Backup.import` merges the file's content into the store (ADR-42; `packages/backup/src/backup.ts`). Deleting the ticket added its key to the `tickets` list's tombstones (scenario 6). `RGA.merge` first adds the other replica's tombstones, then adopts only live rows whose key isn't a tombstone (`packages/entities/src/kinds/rga.ts`, `merge` and `adopt`). The export holds the row live but has no tombstone for it, so the merge keeps the deletion, as it does for a replica that still has the row (ADR-19). ADR-42, Consequences: "It can't undo edits or deletions made after the export, because the newer edit wins."
- **Verdicts.** `backupHoldsTicket`, `deletionSurvivesOnA` (the board present and the ticket absent, right after the import and after settling), `deletionSurvivesOnB`, `deletionSurvivesOnServer`.

### Scenario 13: Edit during a stall

- **Setup.** A board seeded with 10 tickets, opened on A and B, under `regular-3g` (the slowest shaped profile).
- **Steps.** 10 trials for each stall length: 5,000 and 30,000 ms. Each trial stalls A's proxy, and A changes the priority 200 ms into the stall. Record the delay from the edit to B's display, the delay from the end of the stall to B's display, and every new connection on either proxy, with its time.
- **Expected** (both lengths):
  - No reconnects on A or B during or after the stall.
  - No missing updates.
  - `stallEndToDisplay` is about scenario 4's `A->B` delay under `regular-3g` on 10 tickets (lower bound ≈ 327 ms).
  - `editToDisplay` is about the stall length minus 200 ms plus `stallEndToDisplay`.

  See [the 30 s stall](#the-30-s-stall) for the derivation and the alternative outcome. Only 5 s and 30 s reach the timeouts the derivation names; a shorter stall has the same expected outcome as 5 s.

- **Source.** `packages/sse-connector/src/event-stream.ts`, `examples/server/src/server.ts`, `examples/react/src/modules/sync/reconnect-with-backoff.ts`.
- **Verdicts.** None; stall records only.

```mermaid
sequenceDiagram
	participant A as Page A
	participant P as Proxy A
	participant S as Sync server
	participant B as Page B
	Note over P: stall starts, socket stays open
	A->>P: priority edit, 200 ms into the stall
	Note over P: bytes held, no reconnect expected
	Note over P: stall ends (2 s, 5 s or 30 s)
	P->>S: POST /sync released
	S->>B: SSE entries frame
	Note over B: editToDisplay and stallEndToDisplay<br/>on the Node clock
```

### Scenario 14a: Concurrent edits with a fast clock

- **Setup.** Starting state. Unshaped. A's clock runs ahead by the skew (2 minutes, then 1 hour); B's is correct. See [Clock skew](#clock-skew).
- **Steps.** A goes offline and renames the ticket to `Renamed on A`. Then, within 10 s and later in real time, B renames it to `Renamed on B`. A comes back online.
- **Expected.** A and B: title `Renamed on A`, for both skew sizes. A wins although B edited last. A user would expect B's edit, so this is a lost update caused by the clock. The [lost window](#lost-window), from B's edit, is `"over-cap"` with `capMs` 15,000, because B's title never shows on A.
- **Source.** [Clock skew](#clock-skew).
- **Verdicts.** None; the skew record holds the expected and observed winner.

### Scenario 14b: Sequential edits with a fast clock

- **Setup.** As 14a.
- **Steps.** A renames the ticket to `Renamed on A`, and B shows it. Then B renames it to `Renamed on B`.
- **Expected.** A and B: title `Renamed on B`, for both skew sizes, which is what a user expects. B's winning timestamp has the physical time of A's skewed stamp, about the skew ahead of real time, because B's clock adopted it. The [lost window](#lost-window), from B's edit, is a number: the rename and one propagation.
- **Source.** [Clock skew](#clock-skew).
- **Verdicts.** None; skew records.

### Scenario 14c: Sequential edits with a slow clock

- **Setup.** As 14a, but A's clock runs behind by the skew.
- **Steps.** B renames the ticket to `Renamed on B`, and A shows it. Then A renames it to `Renamed on A`, so A edits last in real time.
- **Expected.** A and B: title `Renamed on A`, for both skew sizes, which is what a user expects. The [lost window](#lost-window), from A's edit, is a number: the rename and one propagation.
- **Source.** [Clock skew](#clock-skew).
- **Verdicts.** None; skew records.

### Scenario 15a: The old build keeps a new field

- **Setup.** Device A runs the next build at `http://localhost:3101`, device B the current ("old") build at `http://localhost:3100`. The server runs the old schema. B creates the starting state and is on the board page. A stays on the boards list (`/`) and acts through the store hook only, because the next build's board page crashes on a `review` ticket (see [The unknown status value](#the-unknown-status-value)). Console errors (`console` messages of type `error`, and `pageerror`) are collected on both devices from the first navigation. Unshaped.
- **Steps.** A sets `estimate` to 5 on the ticket. After B has received it, read B's `state` for the ticket and its card. B then renames the ticket to `Renamed on the old build`.
- **Expected.**
  - A: title `Renamed on the old build`, `estimate` 5.
  - B, before renaming: the ticket's keys are exactly the declared fields `assignee`, `comments`, `description`, `id`, `labels`, `links`, `priority`, `status` and `title`, with no `estimate`; the card shows nothing extra.
  - B, after renaming: title `Renamed on the old build`.
  - Server (read from `remote.store.encode()`, because its schema doesn't declare `estimate`): title `Renamed on the old build`, `estimate` 5.
  - No console errors on A or B.
- **Source.** ADR-35: `MapReconciler.conform` keeps fields the schema doesn't declare, `GMap.merge` takes the union of field names, and an old replica re-encodes the hidden field (`packages/store/src/reconciliation/map-reconciler.ts`). The store reads only the fields the schema declares (ADR-35; `packages/store/src/projections/projector.ts`), so B doesn't show it. B's rename changes only the `title` register, because the app edits the draft in place (`edit-ticket-dialog.tsx`). Replacing the row with a copy would drop the hidden field (ADR-35, Consequences), and the app doesn't do that.
- **Verdicts.** `fieldSurvivesOnNew`, `fieldSurvivesOnServer`, `titleReachesNew`, `noExtraKeys`, `noErrors`.

### Scenario 15b: The old build edits offline

- **Setup.** As 15a.
- **Steps.** B goes offline and renames the ticket to `Renamed on the old build`. A sets `estimate` to 5. B comes back online.
- **Expected.** A: title `Renamed on the old build`, `estimate` 5. B: title `Renamed on the old build`. Server (read from `remote.store.encode()`): title `Renamed on the old build`, `estimate` 5.
- **Source.** As 15a. B's full push after reconnecting lacks `estimate`, and the server's `GMap` merge keeps the field that only its side has (ADR-35).
- **Verdicts.** `fieldSurvivesOnNew`, `fieldSurvivesOnServer`, `titleReachesNew`.

### Scenario 15c: The new build reads an old ticket

- **Setup.** As 15a.

- **Steps.** B creates a ticket `Created on the old build`.
- **Expected.** A: the ticket with `estimate` 0, and no console errors.
- **Source.** `MapReconciler.conform` fills a declared field that the remote lacks with `reconciler.create(undefined, name, Time.epoch())`, and a `number()` field defaults to 0 (`packages/schema/src/number-shape.ts`). The schema package has no optional form, so the field reads as 0, not as absent.
- **Verdicts.** `shownWithDefaultEstimate`, `noErrors`.

### Scenario 15e: A status value the old build doesn't know

- **Setup.** As 15a.

- **Steps.** A sets the ticket's status to `review` through the store hook. Record B's state and screen. Then B renames the ticket to `Renamed on the old build` through the store hook, and record A, B and the server.
- **Expected.**
  - After `review`: B's state holds status `review`. B's board fails to render: the router's default error screen ("Something went wrong!") replaces the app, the card is in no column, and at least one console error is logged. The server's encoded state holds `review`. A's state holds `review`.
  - After B's rename: A, B and the server hold title `Renamed on the old build` and status `review`.

  See [The unknown status value](#the-unknown-status-value) for the derivation and the alternative outcomes.

  Observed (not an expectation): the crash is `TypeError: Cannot read properties of undefined (reading 'push')` from `columns[ticket.status].push(...)`. The record also keeps the number of column regions on the page (0 on the error screen, so "card in no column" is read together with it) and the number of cards for the ticket's key on the whole page.

- **Source.** [The unknown status value](#the-unknown-status-value).
- **Verdicts.** `valueReachesOld`, `valueSurvivesOnServer`, `valueComesBack`, `oldBoardFails` (passes when the board fails as expected; its observed screen and errors are kept in the record).

### Scenario 16: Convergence property tests

- **Setup.** 3–5 in-memory replicas of the Kanban schema in Vitest (Node), one of them a server-style merging replica that every other replica exchanges state with (ADR-22). Each replica has its own module instance, so its own clock and replica id, with a random clock offset of up to ±1 hour, including zero. Every exchange goes through the real encoding (`JSON.stringify` of `encode().data` and `JSON.parse` before `merge`).
- **Steps.** `fast-check` with `numRuns: 10_000` and up to 50 operations per run: ticket creation, field edits (status, priority, title), deletion, and moves within and between columns, delivered in random order with duplication, delay and partitions that heal. The seed is recorded.
- **Expected.** All five properties hold in every run, with no counterexample:
  - all replicas hold equal state after the final exchange;
  - concurrent edits to different fields of one ticket all survive;
  - for concurrent edits to one field, the value with the greatest timestamp wins;
  - a deleted ticket stays deleted;
  - each ticket appears exactly once in the order.

  These values are kept under `server` in `expectations.ts`, because the property tests have no browser sessions and every replica converges on the server-style replica.

- **Source.** Every entity merges as a join (ADR-36); timestamps are totally ordered (ADR-09); fields merge independently (ADR-35); tombstones win (ADR-19); rows are keyed and ordered by RGA positions (ADR-36, "Order and move list rows with RGA positions").
- **Verdicts.** None; one property record per property.
- **Settings.**
  - **Clock.** Each replica's apply and merge run with only `Date` faked, set to the real time plus the replica's offset. Timers and `performance` stay real.
  - **Concurrency.** The runner keeps a vector clock per replica. Two writes are concurrent when neither replica had merged state containing the other write when it wrote.
  - **Restamped writes only.** A write counts only when it restamped the field's register. A write that sets the current value keeps the old timestamp.
  - **Where properties 2 and 3 apply.** These properties can be checked only in runs where such concurrent writes occur. Each property record carries `applicableRuns`, the number of runs that had a case to check.
  - **Property 3 checks every field.** The greatest timestamp over every write and every replica's state must win on every field, concurrent or not.
  - **Replay.** Replica ids are random and the fake time follows the real clock. A counterexample therefore replays the same operations, deliveries and offsets, but not necessarily the same timestamps or the same tie-breaks between equal times.

### Scenario payload: Payload size

- **Setup.** Boards seeded with 10, 100, 1,000 and 10,000 tickets. Unshaped.
- **Steps.** One priority edit on A per size. Count bytes per direction in A's proxy (up) and B's proxy (down) after both are quiet. Record the raw payload (the decoded POST body and the decoded SSE `data:` payload of the `entries` event), the bytes on the wire (compressed, with HTTP headers and framing), the payload's `Content-Encoding` (the push request's for `up` and `echo`, the stream response's for `down`), and gzip and brotli sizes of the raw payload computed offline at default levels (gzip level 6, brotli quality 11), each compressed on its own. Each device's capture starts before its event stream opens, because a gzip stream can only be decoded from its start.
- **Expected.**
  - The server store holds only the measured board. The raw payload of one edit is the whole encoded `boards` root, so it grows linearly with the number of tickets: about 1.55 KB per ticket, or about 16 KB, 155 KB, 1.55 MB and 15.5 MB.
  - The push and the stream are gzip (`Content-Encoding: gzip`), so the bytes on the wire are the compressed payload plus HTTP headers and framing.
  - A push is compressed on its own, so its wire size is close to the offline gzip estimate.
  - A stream event can refer back to earlier events of the same stream, but only within gzip's 32 KB window, so the saving over the offline gzip estimate is large for small boards and shrinks as the root outgrows the window. No ratio is fixed in advance.
  - A doesn't receive its own change. B receives one `entries` event and pushes its merged state back once (`direction: echo`), with the same decoded size as A's push.
  - The gzip and brotli estimates are well below the raw size, because the encoding repeats field names, kind names and the replica id in every timestamp (ADR-09, "Over the wire the replica repeats in every stamp and compresses away").

  This describes the cost of exchanging whole state entries. It is not a comparison with another design.

- **Measurement.**
  - `rawBytes` is the decoded payload: the push body for `up` and `echo`, the `data` of the `entries` event for `down`.
  - `wireBytes` is the edit's traffic on the wire: for `up` and `echo`, the `POST /sync` request head and compressed body; for `down`, the HTTP chunks that carried the compressed `entries` event.
  - `otherWireBytes` is everything else the same proxy carried in that direction during the window: push response heads and heartbeat chunks (`: ping`, every 5 s).
  - The capture (`harness/network/payload-capture.ts`) records every connection from its first byte, so it decodes a gzip stream from its start. It gunzips push bodies, decodes the stream as far as it was flushed, and maps each HTTP chunk to the decoded bytes it produced. A connection opened before the capture started is ignored, and the run fails if such a connection carries bytes in the window.
  - The run fails unless the push body on the wire equals the body the browser sent, the proxy and the browser agree on `Content-Encoding`, and every byte of both proxies in both directions is parsed.
  - The window ends when both proxies have been quiet together for 500 ms, so a frame or request delayed beyond that is missed. A heartbeat is attributed by its content, not by its cause. One sample per board size gives no spread.
  - Not covered: Playwright answers the CORS preflight itself (see Timing method), so the preflight that a gzip push needs (`Content-Encoding` isn't a CORS-safelisted request header) never reaches the proxy and isn't measured.
- **Source.** ADR-36 ("A message grows with the root, not with the edit"); `examples/server/src/server.ts` (gzip stream, gunzip of pushes, no echo to the pushing client); `packages/sse-connector/src/sse-connector.ts` (gzip pushes); ADR-42 "Compress sync traffic".
- **Verdicts.** None; payload records only.

## Derivations

### Clock skew

`Time.compare` orders two timestamps by physical time, then logical counter, then replica id (ADR-09; `packages/time/src/time.ts`). `Time.now()` ticks the shared clock: if `Date.now()` is ahead of the clock's physical time it takes `Date.now()` with counter 0, otherwise it keeps the physical time and increments the counter (`GlobalTime.tick`). `GlobalTime.receive` moves the clock to any remote timestamp that is later, with its counter (`packages/time/src/global-time.ts`).

`receive` is called on merge. `Store.merge` decodes every incoming entry before committing (`packages/store/src/store.ts`), and `LWWRegister.decode` calls `Time.receive` for each register's timestamp, as `RGA.decode` does for each position (`packages/entities/src/kinds/lww-register.ts`, `rga.ts`). So a device that has merged a remote timestamp mints only later ones.

With A's clock fast by the skew s:

- **14a.** A's offline edit at real time t₁ is stamped at about t₁ + s. B hasn't seen it, so B's edit at t₂ > t₁ is stamped at the later of t₂ and the latest A stamp B received before A went offline (at most t₀ + s, with t₀ < t₁). Both are below t₁ + s as long as s exceeds t₂ − t₁, which holds for both skews with B's edit within 10 s. A's edit wins on both devices.
- **14b.** When B merges A's stamp (T, c), its clock moves to (T, c). B's later edit ticks: `Date.now()` is behind T, so B stamps (T, c + 1), which is after A's. B wins. Its stamp carries A's physical time, about s ahead of real time, and B keeps stamping at T with a rising counter until real time passes T. This is the clock poisoning ADR-21 accepts.
- **14c.** With A's clock slow, B's edit at real time t carries t. A merges it and its clock moves to t. A's later edit ticks with `Date.now()` behind t, so it stamps (t, c + 1) and wins.

Scenario 14b, the case where the clock catches up on receive:

```mermaid
sequenceDiagram
	participant A as Device A (clock fast by s)
	participant S as Sync server
	participant B as Device B
	A->>S: edit stamped (T, c), T ≈ now + s
	S->>B: entries
	Note over B: Time.receive moves B's clock to (T, c)
	B->>S: later edit stamped (T, c + 1)
	S->>A: entries
	Note over A,B: B's edit wins on both devices
```

**Fake clock.** Only A's context uses Playwright's clock, shifted before the app loads. The method is fixed:

1. Use `page.clock.setSystemTime(Date.now() ± s)` if the guard test confirms that it fakes `Date` only, leaving timers, `requestAnimationFrame` and `performance.now()` real.
2. Otherwise, use `page.clock.install({ time: Date.now() ± s })` followed at once by `page.clock.resume()`, so the fake clock runs at real speed.

The runner never calls `pauseAt`, `runFor` or `fastForward`, so A's reconnect and backoff timers fire as in real time. The guard test's result and the method used are required in the run-log entry of every run that includes scenario 14. No timings are taken from A's page.

**Guard gate.** The guard test runs first, and every scenario-14 case depends on it: if the guard fails, no case runs on an unconfirmed method.

**Process clock.** The sync server's clock receives A's stamps too. See Clock hygiene for why scenario 14 runs last and isolated. `pnpm evaluate` leaves scenario 14 out, and `pnpm evaluate:skew` runs it alone, with each test as its own Playwright project and so in a fresh worker process.

#### Lost window

Every skew record carries `lostWindowMs`, measured on the Node runner's clock (`performance.now()`), with `capMs` naming its cap.

- **14a–14c.** From the edit a user expects to win (B's in 14a and 14b, A's in 14c) until both devices show its title, polled every 100 ms. The cap is the 15,000 ms settle timeout, after which the value is `"over-cap"`. 14a is expected to be `"over-cap"`: that is the designed lost update, B's title never shows on A. In 14b and 14c the value is the rename and one propagation.
- **Start marks.** Each start mark is taken just before the runner starts driving the rename (open the card, fill the title, Tab, Escape), not at the commit, so a window includes about 50–80 ms of UI driving. Small 14b and 14c values are not propagation latencies.

### The 30 s stall

- **The stall hides nothing from the endpoints.** A stall holds forwarding in both directions but keeps the sockets open, and the proxy has no backpressure. The server keeps writing a heartbeat comment to A's event stream every 5 s (`HEARTBEAT = 5_000` in `examples/server/src/server.ts`), and those writes succeed into the proxy's buffer. The server sees no error and doesn't end the stream.
- **The client has no liveness check.** `EventStream` reacts only to `error` events whose `readyState` is `CLOSED` (`packages/sse-connector/src/event-stream.ts`); the connector counts as connected after the first `snapshot` event, and a `snapshot` after the browser reconnects the stream on its own makes the engine push its full state. Nothing on the client watches the heartbeats or times out a silent stream, and the browser's `EventSource` has no read timeout. `reconnectWithBackoff` acts only on a disconnect or on an error while connected (`reconnect-with-backoff.ts`). A stalled stream raises neither.
- **A's push waits in the proxy.** A's edit triggers a `POST /sync`. Its connection opens at once, because the proxy accepts connections during a stall, but its bytes are held. `fetch` has no default timeout. Node's `headersTimeout` (60 s) likely starts when the connection opens rather than at the first byte, but even so it exceeds the longest stall (30 s), and `requestTimeout` (300 s) is longer still, so neither fires. When the stall ends, the push reaches the server, which merges it and streams the change to B over B's connection, which never stalled.
- **Expected for all three lengths.** No reconnects on A or B. No missing updates. B shows the edit about one ordinary `A->B` delay after the stall ends. The app never notices the stall. That also means a truly dead stream, for example one dropped silently by a NAT, would go unnoticed until A's next push fails. That is a finding about the application's connection handling, not about Goodstate's merge.
- **Alternative outcome for 5 s and 30 s.** If the browser reuses a keep-alive connection for the push that the server closed while the stall held the request, Node's `keepAliveTimeout` (5 s) would have ended it. Chromium then either resends the request on a new connection, which costs one more connection but no reconnect, or `fetch` rejects. If `fetch` rejects, the outbox keeps the batch (`outbox.ts`), the engine reports the error while connected, and `reconnectWithBackoff` reconnects after 0.5–1 s, which shows as a reconnect on A just after the stall and adds about a second to `stallEndToDisplay`. That would mean the edit still arrives, through the app's recovery path rather than the open connection.

### The unknown status value

- **The store accepts any value.** The next build's status enumeration adds `review` (`evaluation/next-schema/index.ts`). The old build and the server decode the ticket's `status` as an `LWWRegister`. `RegisterReconciler.conform` checks only the entity's kind, never its value (`packages/store/src/reconciliation/register-reconciler.ts`), and the enumeration shape accepts any string (`packages/schema/src/enumeration-shape.ts`). So the old build merges `review` without an error, keeps it, re-encodes it and returns it from `state`, typed as an `UndeclaredLiteral`. ADR-42 states this: "an enumeration literal the store dropped stays in the state". The server keeps it the same way.
- **The old board breaks.** The board groups tickets with `groupByStatus`, which builds a fixed object with the four known statuses and calls `columns[ticket.status].push(...)` (`examples/react/src/features/board/board-columns.ts`). For `review`, `columns.review` is undefined, so rendering `BoardGrid` throws a `TypeError`. No route sets an `errorComponent`, so TanStack Router's global boundary catches it and shows its default "Something went wrong!" screen in place of the whole app, and React reports the caught error with `console.error`. The card is in no column. The boards list survives, because its progress counts only add `NaN` for the unknown key (`board-card/index.tsx`). B can't open that board until the ticket's status changes to a known value, which only the new build can do through the UI, and the broken state survives a reload because it is persisted.
- **The value survives an old edit.** When B renames the ticket through the store hook, the draft's `status` still reads `review`, and `RegisterReconciler.reconcile` writes only values that differ (`Object.is`), so the status register keeps its value and timestamp. The rename reaches A and the server with status `review`.
- **The new build's board page fails as well, as an artifact of the evaluation.** The next build is the same application code with only the schema swapped. `BoardGrid` renders one column per `status.literals` entry, but `groupByStatus` still builds only four columns, so `columns.review` is undefined for every board, with or without a `review` ticket. A real new version would update this code. That is why the new device stays on the boards list in scenario 15. This failure is recorded but is not counted against schema evolution.
- **Attribution.** The crash is in the application, which looks the status up without checking it. Goodstate passes undeclared literals through and includes them in the inferred type, but the lookup still compiles, because the app's `Status` is that inferred type. So schema evolution covers added fields (ADR-35), while an app has to handle added enumeration values itself.
- **Alternative outcomes.** If B's board renders and hides the card, or shows it elsewhere, the application handles unknown values, and the record says where the card went. If no console error is logged, the board still fails, and silently, which is worse. If `review` doesn't come back to A after B's edit, the old build drops unknown values on write, which would contradict ADR-35 and ADR-42 and is a Goodstate finding.

## Principles

Criteria for Kleppmann et al.'s seven ideals, in observable terms. Petr applies them in the chapter, one evidence line per mark. An ideal without evidence is rated "unassessed". Each shortfall is attributed to Goodstate, the application, the browser platform, or the need to coordinate shared state. The response-time limits are Nielsen's: 0.1 s feels instantaneous, 1 s keeps the user's flow, and 10 s is the limit of attention. Petr confirmed them on 2026-12-17.

| Principle                      | Evidence                         | Meets                                                                                                                                                                                                                                               | Partly meets                                                                                                                                                                                                                                                                                                                                                      | Does not meet                                                                                                                                                                           |
| ------------------------------ | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Responsiveness ("no spinners") | 2a, 4a, 4b                       | both offline edits update the store and the card in 2a; every local median and p95 in 4a is at most 100 ms in both directions at both sizes under all four profiles; and the warm and cold offline load medians in 4b are at most 1 s at both sizes | the remaining measured cases, for example a 4a p95 above 100 ms while the 10-ticket medians stay within the limit, or the board opens offline in 4b but a load median exceeds 1 s                                                                                                                                                                                 | a local edit requires a server reply, `movedOffline` or `acceptsFurtherEdit` fails in 2a, a local median in 4a exceeds 100 ms at 10 tickets, or the board fails to render offline in 4b |
| Access across devices          | 3, 4, 7                          | 3 and 7 pass under every profile, and 4 has no missing updates under every profile and board size                                                                                                                                                   | 3 and 7 pass under every profile, but 4 has missing updates or delays above 10 s under some profile or board size                                                                                                                                                                                                                                                 | an edit is lost, wrong or never arrives in 3 or 7                                                                                                                                       |
| Offline operation              | 2a, 8                            | every verdict of 2a and 8 passes                                                                                                                                                                                                                    | `movedOffline` and `acceptsFurtherEdit` pass in 2a, but `appLoaded` or `editRestored` fails in 2a or 8, or `editReachedB` fails in 8                                                                                                                                                                                                                              | `movedOffline` or `acceptsFurtherEdit` fails in 2a, or `appLoaded` fails in 2a and in 8 under every profile                                                                             |
| Collaboration                  | 3, 4, 5a, 5b, 6, 9, 13, 14, 16   | 3, 5a, 5b, 6 and 9 pass under every profile; 13 has no missing updates; 16 has no counterexample; 4 at 10 tickets has a median under 1 s under every profile; and no edit loses to a skewed clock in 14                                             | convergence and the deletion rule hold, but 4 exceeds 1 s median at 10 tickets under some profile, 13 needs a reconnect to deliver, a skewed clock makes a later sequential edit lose (14b or 14c ends with a winner other than the user's expected one), or a concurrent edit loses to a skewed clock (14a, which by design caps this principle at partly meets) | sessions disagree after the settle timeout, an edit other than the named loser is lost in 3, 5, 6, 7 or 9, a ticket is duplicated, or 16 finds a counterexample                         |
| Long-term access               | 10, 11a, 11b, 15a, 15b, 15c, 15e | 10, 11a and 11b pass, the export is readable without Goodstate (`readableWithoutGoodstate` in 10), old and new builds keep each other's fields (15a–15c), and an unknown status value leaves the old build usable (15e)                             | data survives export, import and mixed versions, but some version combination breaks the UI (15e) or parts of the export need Goodstate to interpret                                                                                                                                                                                                              | an export or import loses data, or mixed versions lose a field or value                                                                                                                 |
| Security and privacy           | analysis only                    | data is end-to-end encrypted, so the sync server can't read it                                                                                                                                                                                      | the server can read the data, but access is authenticated and limited to the account                                                                                                                                                                                                                                                                              | the server stores and reads plaintext state and serves it without authentication                                                                                                        |
| Ownership and control          | 10, 11a, 11b                     | the user can export everything at any time, offline included, in a documented format, and restore a working, editable copy on another origin without the provider (11a)                                                                             | export and import work, but restoring needs the provider, or the format needs Goodstate to read                                                                                                                                                                                                                                                                   | data can't leave the app, or can't be restored without the provider                                                                                                                     |

Responsiveness applies its columns in order: "does not meet" first, then "meets", and "partly meets" for every other measured case. If a required experiment is absent or invalid, the principle is unassessed unless the available evidence already establishes a failure.

Notes for the analysis rows:

- **Security and privacy.** No encryption is implemented. The sync server is a merging replica that must read the state to merge it (ADR-22), and `createServer` has no authentication on `/sync` (`examples/server/src/server.ts`). Sign-in is a client-side check that the passkey's credential id belongs to a user in the shared state, and nothing verifies the assertion's signature (`examples/react/src/features/authentication/authentication.ts`, `signIn`). The rating rests on this analysis, as the design says.
- **Ownership and control.** Clearing site data and whether the browser grants persistent storage (`navigator.storage.persist()`) are out of scope (design, Non-goals). The chapter can cover `persist()` from the documentation.
- **Recovery from accidental deletion.** 11c is recorded as evidence for the chapter's discussion of ownership and control. It doesn't change the rating criteria. When 11c passes, a backup moves data but can't recover a deleted ticket once the deletion has synchronized. This is attributed to Goodstate: `import` merges by design (ADR-42), and the library offers no history or rollback. If 11c fails because the ticket comes back, the import works as a restore but breaks the deletion rule of scenarios 6 and 16, and the shortfall is a Goodstate finding.

## Development history

Drafts of this protocol were revised during development, before any reportable run. The development runs in the [run log](run-log.md) ran against those drafts and name their draft versions. The drafts merged scenarios that repeated another scenario's checks, dropped the board-size extension to 10,000 tickets, added 11c, added the rendered-card checks to 2a, 3 and 8, and adapted the text to compressed sync traffic (#239). Development data informed two revisions:

- **Scenario 4's lower bounds** use the wire sizes from the development payload run named in scenario 4, measured after sync traffic became compressed. The only timing data seen before was a two-trial development run of scenario 4 at 1,000 tickets under `slow-4g`, before compression (`evaluation/.dev-results/2026-12-17T07-52-21.488Z-60788ef/`): all four samples were missing, as the draft then predicted.
- **The responsiveness criteria and the statistics** were revised after the development runs of 2026-12-17. The draft rated a profile dependence of 4a by overlapping 95% confidence intervals of the medians. In `2026-12-17T17-36-32.546Z-7aea3f7`, the intervals for A at 1,000 tickets were 26.6–28.0 ms under `dense-4g` and 28.2–28.9 ms under `regular-3g`, with medians 1.1 ms apart, so the draft rated responsiveness "partly meets" although both time limits were met. The current criteria rate those runs, with the rendered-card checks of `2026-12-17T19-23-18.023Z-7aea3f7`, "meets". This is a retrospective reading of development data. The release run is rated by this protocol, whatever its outcome.
