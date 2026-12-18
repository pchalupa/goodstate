# Evaluation test-case candidates: what the evaluation design does not yet test, and what to add

Researched **2026-12-16**. This note proposes test cases that extend the [evaluation design][spec] (scenarios 1–16, the payload-size test, network profiles, output format). Every proposal is checked against the spec's non-goals and anti-goals. Sources are the spec's own sources, the Goodstate code, Kleppmann et al.'s local-first essay, published CRDT and Jepsen testing practice, and the browser specifications.

**This repository** at commit `60788ef4` (merge of `main` into `goodstate-dsr`, 2026-12-16). All `file:line` references point at that commit. The working tree also had uncommitted changes from a parallel session building the harness (`evaluation/`, `examples/react/src/modules/evaluation/`, and edits to `vite.config.ts`, `fixtures.ts` and `main.tsx`). I did not read or rely on them. Nothing was executed.

**Papers, documentation and source code** are listed in §7. Two background agents read the external sources on 2026-12-16 and returned quotes with anchors. I checked the claims I use against the quoted text. Their unverified points are listed in §7 under "Not verified".

---

## 1. Question and scope

Which test cases would add evidence to the evaluation design for the research question "to what extent can such applications fulfil the principles of local-first software"? The spec defines the evaluation: Kanban board, production build, Playwright contexts as devices, a per-device TCP proxy, fast-check at library level. I looked for three kinds of gap: Goodstate behaviour with no matching scenario, failure classes that the CRDT and sync literature tests for, and browser failure modes that fall outside the spec's non-goals. Each candidate has to fit the spec's record format and run matrix.

## 2. Gaps found

| #   | Gap                                                                                                                                             | Source showing it matters                                                                                                                                                                                                                         | Principle / requirement                            | Spec covers it?                                                              |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- | ---------------------------------------------------------------------------- |
| G1  | The example sync server keeps state only in memory. A restart loses it, and clients have to repopulate it                                       | `examples/server/src/index.ts:8`; full-state push on connect `packages/sync-engine/src/sync-engine.ts:52-56`; prior note §5 item 4 ([evaluation-methods][prior] §5); Automerge `sync_test.ts:417` "re-sync after one node crashed with data loss" | Long-term access, ownership                        | No                                                                           |
| G2  | Nobody authenticates the server. CORS allows any origin. The session is an unsigned client cookie. Sign-in checks no signature                  | `examples/server/src/server.ts:25,32-72`; hono `cors` default `origin='*'`; `examples/react/src/features/authentication/session.ts:5-13`, `authentication.ts:24,56-75`; WebAuthn L3 §13.4.3                                                       | Security and privacy                               | No. The evidence table says "none … the rating rests on analysis"            |
| G3  | Merge accepts schema-invalid values: no enumeration or type check on registers                                                                  | `packages/store/src/reconciliation/register-reconciler.ts:26-28`, `projections/register-projector.ts:16-18`; ADR-42 "checks only kinds"                                                                                                           | Security (integrity), long-term access             | Partly (15e, for one new status value)                                       |
| G4  | A far-future timestamp drags every clock forward. A counter near its maximum then makes every later write throw                                 | `packages/time/src/global-time.ts:26-56`; ADR-21 "known limitations"; HLC paper §4.1 rejects out-of-bound messages; Kingsbury "The trouble with timestamps" (blog)                                                                                | Collaboration, security                            | Partly (14, skew of 2 min and 1 h, but no poisoning and no overflow)         |
| G5  | RGA positions and tombstones are never pruned, so state grows with every move and deletion, not only with board size                            | `packages/entities/src/kinds/rga.ts:124-131,202-220,289-297`; ADR-19 and ADR-36 Consequences; Kleppmann et al. §4.2.4 "CRDTs accumulate a large change history"                                                                                   | Responsiveness, long-term access                   | No. Payload and 4b vary board size only, on freshly seeded boards            |
| G6  | One edit sends the whole `boards` root (every board), and every other connected client sends it back                                            | `packages/store/src/store.ts:138-168`; `examples/schema/src/index.ts:79-83`; ADR-18 l. 48, ADR-22 Consequences; Enes et al. ICDE 2019 on back-propagation                                                                                         | Responsiveness, collaboration                      | Partly (payload test on one board, no echo)                                  |
| G7  | Each tab opens its own `EventSource`. Over HTTP/1.1, Chromium allows 6 sockets per host                                                         | `examples/react/src/store.ts:14`; HTML SSE authoring notes; Chromium `client_socket_pool_manager.cc`                                                                                                                                              | Access across devices, collaboration               | No                                                                           |
| G8  | IndexedDB writes blindly put whole roots. A tab holding a stale copy can overwrite another tab's edit in storage until the broadcast arrives    | `packages/indexdb-connector/src/index-db.ts:22-38`; Chapter 7 claims the read-merge-write remedy ([web chapter][ch-web] l. 62-65)                                                                                                                 | Offline operation, collaboration                   | Partly (9 checks memory and sync, not storage)                               |
| G9  | Crash durability: Chrome's IndexedDB default is `relaxed` since Chrome 121. A crash between the input and `complete` loses the edit             | IndexedDB 3.0 #transaction-durability-hint; Chrome blog; `index-db-transaction.ts:7` passes no durability option                                                                                                                                  | Offline operation, ownership                       | No (2b and 8 restart gracefully)                                             |
| G10 | App update: `autoUpdate` forces `skipWaiting` and `clientsClaim` and deletes outdated precache. Old tabs keep running old code next to new tabs | `examples/react/vite.config.ts:10`; vite-plugin-pwa 2.0.0 `dist/index.js:874-877,835`; SW spec #service-worker-global-scope-skipwaiting; Kleppmann et al. §2.5                                                                                    | Long-term access                                   | No (15 uses two devices, not one profile)                                    |
| G11 | Invariants that need coordination, such as unique names and short display keys, can't hold offline                                              | `board-form.tsx:43`, `ticket-key.ts:2-4`; methodology chapter l. 37; Kleppmann et al. TPDS §3.5 "retains both"                                                                                                                                    | Collaboration; attribution to "need to coordinate" | No                                                                           |
| G12 | Indeterminate pushes: the request reached the server but the response was lost, or the stream is up while POSTs fail                            | `outbox.ts:44-70`; `reconnect-with-backoff.ts:55-57`; prior note §5 item 3; Elle §6.1 "duplicate writes"                                                                                                                                          | Sync after reconnection                            | Partly (existing `devices.spec.ts:52` aborts pushes; 7 cuts both directions) |
| G13 | Property test 16 checks agreement but not that every created ticket survives. It also never restarts a replica                                  | spec anti-goal "Checking only that sessions agree"; Jepsen `set-full` checker; ADR-21 (fresh identity per start)                                                                                                                                  | Collaboration                                      | Partly                                                                       |
| G14 | A backup can't restore a deleted ticket into a synced replica set                                                                               | ADR-42 Consequences; `rga.ts:82,184,265`; contrast with [web chapter][ch-web] l. 97-99                                                                                                                                                            | Ownership, long-term access                        | No (11b covers merging only)                                                 |

## 3. Candidate scenarios

Numbering continues from the spec. The spec has no scenario 12: it jumps from 11 to 13. I start at 17 so a later 12 doesn't collide. "Unshaped" and "every profile" refer to the spec's run matrix. Expected values come from reading the code at `60788ef4`. Where code alone can't settle a value, the entry says so and names what the builder must read.

### 17. The sync server loses its state

**Setup.** Two devices A and B on one board of 10 tickets, synced through the fixture's in-memory server (`examples/react/e2e/fixtures.ts:29-46` builds `createServer(new Store(schema))`). The ticket T1 was deleted earlier, so a tombstone exists.

**Steps.**

- **17a, restart while both are connected.** Close the server and start a new one with an empty `Store` on the same port. Wait for both devices to reconnect. Read the server's state directly.
- **17b, restart while A is offline with an unsynced edit.** A goes offline and edits T2's title. Restart the server. B reconnects first. Then A reconnects.
- **17c, resurrection check.** Device C was offline since before T1 was deleted and still holds T1 live. Restart the server. C reconnects before A and B, then A and B reconnect.

**Expected values.**

- The new server's first event carries its empty state (`server.ts:45`). Each client merges it, which changes nothing, and once connected pushes its full state (`sync-engine.ts:52-56`; on an `EventSource` auto-reconnect, `sync-engine.ts:74-76`).
- The server then holds the full board, including T1's tombstone (`rga.ts:202-220` encodes tombstones).
- 17b: T2's new title reaches B and the server.
- 17c: T1 is live on the server briefly after C pushes. It is deleted everywhere once A or B pushes, because tombstones win (`rga.ts:184`, ADR-19 "A tombstoned key wins over everything").
- Every ticket appears exactly once on all three devices and on the server.
- Reconnection goes through `EventSource`'s own retry: a refused connection behind the proxy is a network error, so the browser re-establishes it (HTML #reestablish-the-connection). The delay is implementation-defined ("a few seconds", #concept-event-stream-reconnection-time). Record time from restart to repopulated server; don't assert it.

**Principle.** Long-term access and ownership: the server is not the source of truth. The essay's litmus test asks whether apps keep working "even if all servers are shut down" ([Kleppmann et al.][lfs] §4.3.4, p. 175). Also offline operation (17b).

**Run matrix.** Unshaped. **Kind:** `functional`, with server state recorded as in 15's server checks. **Cost:** low. The fixture already owns the server; restarting on a fixed port is the only new piece. **Motivation:** prior note §5 item 4; Riak's object-deletion documentation on resurrection by a node that was offline during the delete; Automerge `javascript/test/sync_test.ts:417`.

### 18. Indeterminate and one-sided failures

**Setup.** A and B connected, one board.

**Steps.**

- **18a, response lost.** Route A's next sync `POST` so the request reaches the server and the response is dropped: Playwright's `route.fetch()` followed by `route.abort('connectionreset')`. A edits one ticket's priority once.
- **18b, POSTs fail while the stream stays up.** The server answers A's POSTs with 503 for 5 s, then recovers. A edits once at the start.
- **18c, stream down while POSTs work.** Cut only A's SSE socket at the proxy and refuse new streams for 5 s, while POSTs pass. A and B each edit once.

**Expected values.**

- 18a and 18b: the failed send rejects (`sse-connector.ts:60`). The outbox re-queues the batch (`outbox.ts:58-62`) and reports through `onError` while connected (`sync-engine.ts:35-37`).
- `reconnectWithBackoff` then schedules `reconnect()` after a jittered delay between 0.5 and 1 s for the first failure (`reconnect-with-backoff.ts:31-39,55-57`). The reconnect pushes the full state (`sync-engine.ts:52-56`).
- 18a: the server receives the same root twice. The second merge changes nothing and sends no event (ADR-22, "merges that change nothing don't notify").
- B shows the edit exactly once. Record delivery delay against the backoff bounds.
- 18c: A's edit reaches B through the POST, so B shows it. B's edit reaches A only when A's stream returns, through the full state the server sends on connect (`server.ts:45`).
- A cannot see that its stream is down if the socket stays half-open: `event-stream.ts:54-56` reacts only to `CLOSED`. Record whether A reconnected and when.

**Principle.** Sync after reconnection, collaboration. **Run matrix.** Every profile, like 3 and 5–9. **Kind:** `functional`, with delivery delay as an extra observed value. **Cost:** low to medium. 18c needs the proxy to tell the stream connection from POST connections; it can recognise the `GET` request line. **Motivation:** prior note §5 item 3; Elle §6.1 "duplicate writes" (retries); Jepsen's asymmetric partitions.

### 19. Who can read and write the data

These are observations, not pass/fail tests of a requirement. They give the "Security and privacy" row evidence beyond "no encryption".

**Steps and expected values.**

- **19a, unauthenticated read.** From Node, with no cookie, `GET` the sync URL.
  - Expected: `200` with an `entries` event holding every root, including `users` with every user's id, name and passkey public key (`examples/schema/src/index.ts:23-37,80`).
  - No middleware checks identity (`server.ts:25-50`).
- **19b, unauthenticated write.** From Node, `POST` an encoded change: a ticket title with a newer timestamp, taken from 19a's payload.
  - Expected: `204`, and both devices show the new title (`server.ts:52-72`).
- **19c, cross-origin read.** From a page served on an unrelated origin (another port), `fetch` the sync URL.
  - Expected: the response is readable, because hono's `cors()` defaults to `Access-Control-Allow-Origin: *` (`node_modules/hono/dist/middleware/cors/index.js:43`, hono 4.13.19).
- **19d, session forgery.** In a fresh context with no passkey, set the cookie `goodstate-current-user` to another user's id taken from 19a.
  - Expected: the app treats the context as that user. `authenticated()` checks only that the cookie exists (`authentication.ts:85-87`). The cookie is set from JavaScript with no server involvement (`session.ts:5-13`).
  - Record that sign-in generates the challenge on the client (`authentication.ts:24`) and never verifies the assertion's signature against the stored public key (`authentication.ts:67-74`). WebAuthn L3 requires challenges to be "randomly generated by Relying Parties in an environment they trust (e.g., on the server-side)" (§13.4.3).
- **19e, data at rest and in exports.** Read the IndexedDB records through CDP `IndexedDB.requestData`, and open an export with `jq`.
  - Expected: plain JSON entries (`index-db.ts:33`), with every board and every user on every device, and in every export (`backup.ts:28`).
- **19f, offline sign-in.** Sign out on a device that has synced, go offline, and sign in with its passkey.
  - Expected: it succeeds, because sign-in compares against the local `users` root only (`authentication.ts:56-75`).
  - On a new context that never synced, sign-in fails with "Unknown passkey". This is the other side of 19d: sign-in works offline because it doesn't depend on a server, and that is also why it gives no access control.

**Principle.** Security and privacy (19a–e); offline operation (19f). Attribution: these come from the example app and server, not from Goodstate or the browser. The deployed worker uses the same `createServer` (`examples/server/src/worker.ts:30`), but the spec doesn't test the deployment, so the chapter must not claim 19a–c for it from these runs. **Run matrix.** Unshaped. **Kind:** `functional`, one named verdict per probe. **Cost:** low. **Motivation:** Kleppmann et al. §2.6 (pp. 160–161) and §4.3.2 on revocation; SDR review, "Who can inspect stored and transmitted data, including the server operator".

### 20. Schema-invalid and malformed entries from a peer

**Setup.** A and B connected, one board. Payloads are built from 19a's real encoding, so they are well-formed apart from the injected fault.

**Steps.**

- **20a, malformed encoding.** `POST` a `boards` root with one register missing `metadata.timestamp`.
- **20b, unknown entity kind.** `POST` an entry whose `metadata.kind` is `"Counter"`.
- **20c, value outside the enumeration.** `POST` a ticket whose `status` register holds `"archived"`, with a newer timestamp.
- **20d, wrong type.** `POST` a `title` register holding the number `42`, then one holding an object `{ "x": 1 }`.
- **20e, persistence of the damage.** After 20c, take A offline and reload.

**Expected values.**

- 20a and 20b: the server answers `400` (`server.ts:59-63`). `Store.merge` decodes every entry before it commits, so nothing merges (`store.ts:100-123`). Neither device changes.
- 20c and 20d: accepted with `204`. `RegisterReconciler.conform` returns any register unchanged (`register-reconciler.ts:26-28`), and the projector returns the raw value (`register-projector.ts:16-18`). The server stores and broadcasts it, and both devices merge it.
- 20c: the board view calls `groupByStatus`, which runs `columns[ticket.status].push(...)` on an undefined column (`examples/react/src/features/board/board-columns.ts:15-23`, used at `board-grid.tsx:76`). Expected: a `TypeError` during render on both devices.
- 20d: React renders a number but throws on an object child. The builder confirms which component renders `title`, and what TanStack Router's default error boundary shows, because the app defines no error component.
- 20e: IndexedDB stores the merged root, so the failure returns on every load, offline included. The builder records whether any route still lets the user correct the value.

**Principle.** Security (integrity against a buggy or hostile peer); long-term access (one value can lock a user out of their board). This generalises 15e: there a newer build sends `review`, here any HTTP client can. ADR-42 already states the gap: compatibility left to `Store.merge` "checks only kinds, so a changed scalar type or a dropped literal puts values into the state that its inferred type rules out" (ADR-42, Alternatives). **Run matrix.** Unshaped. **Kind:** `functional`. **Cost:** low. **Motivation:** Gomes et al. 2017 §4.4, progress: a node applying a valid operation "must not become stuck in an error state". Automerge keeps fuzz crashers as regression fixtures (`rust/automerge/tests/test.rs:2288`).

### 21. Clock poisoning and counter exhaustion

**Setup.** Library level in Vitest for 21a–b, browser for 21c.

**Steps.**

- **21a.** Call `Time.receive` with a time one year ahead and counter 0, then call `Time.now()` 2²⁰ times.
- **21b.** Call `Time.receive` with a time one year ahead and counter `0xfffff`, then call `Time.now()` once.
- **21c.** `POST` (unauthenticated, as in 19b) a ticket title stamped `+275760-09-13T00:00:00.000Z+fffff+<uuid>`. The timestamp pattern accepts six-digit years (`packages/time/src/time.ts:7-8`). Then try any edit on A and B, and reload.

**Expected values.**

- `receive` adopts any later remote time and counter (`global-time.ts:46-56`). While `Date.now()` is behind that time, `tick` only increments the counter, and it throws `CounterOverflowError` past `0xfffff` (`global-time.ts:8-10,26-38`).
- 21a: the 1,048,576th call throws.
- 21b: the first call throws.
- 21c: every device that decodes the entry (`lww-register.ts:80`) can no longer stamp a write, so every mutation fails. The poisoned timestamp is persisted, so the failure survives a reload.
- The server keeps running, because its merge path doesn't call `Time.now()`. The builder confirms this by grepping the reconcile and merge paths.
- The builder also checks whether a mutation that throws partway leaves a partial write. `Store.commit` notifies the changes collected so far in its `finally` block (`store.ts:147-167`), so a mutation that stamps several fields before the overflow could persist and sync a part of itself.

**Principle.** Collaboration (write availability); security (one request disables writes everywhere). This is evidence for ADR-21's "known limitations". Inference, not tested: ADR-21 calls overflow "practically unreachable" because it needs "more than 1,048,575 stamps … in one millisecond". After poisoning, every stamp falls into one physical millisecond until wall time catches up, so the bound becomes 2²⁰ stamps for the whole system, or one stamp in 21b. **Run matrix.** Unshaped. **Kind:** `skew`, with the skew size and an `overflow` verdict; or `functional`. **Cost:** low. **Motivation:** Kulkarni et al., HLC tech report §4.1 ("a rule to ignore out of bounds messages"); Jepsen `nemesis/time.clj` `bump-time!` and `strobe-time!`; Kingsbury, "The trouble with timestamps" (blog): clocks pushed "days or centuries into the future".

### 22. State growth from history

**Setup.** A board of 100 tickets, seeded programmatically as the board-size rule requires.

**Steps.**

- **History variants:** k moves of tickets within and between columns, for k ∈ {0, 100, 1,000, 10,000}; and d deletions with as many re-creations, for d ∈ {0, 100, 1,000}.
- **Measure per variant:**
  - the encoded `boards` root size, and the bytes for one subsequent priority edit, as in the payload test;
  - the IndexedDB record size;
  - load time, using 4b's offline-warm method;
  - time for B to apply one received edit.

**Expected values.**

- Each move records a new position: its own stamp, the anchor stamp and the key. No position is ever removed (`rga.ts:124-131,274-286`; ADR-36: "Positions only accumulate, and we never change or drop one").
- Each deletion adds a tombstone and keeps the row's old positions (`rga.ts:289-297`; ADR-19: "We accept unbounded growth").
- So bytes grow linearly in k and d at constant ticket count. Inference from the encoding: one position costs roughly 67 characters for the stamp, about 67 for `after` and 36 for the key, plus JSON punctuation. That gives about 200 bytes per move before compression.
- Read time after a merge grows with k: "Rebuilding the order sorts every position the list has ever recorded" (ADR-36, Consequences).
- ADR-36 reports 395,969 → 590,905 bytes for the store memory test after positions were added.

**Principle.** Responsiveness and long-term access: a board used for months carries its history. This also guards against the "showcase" anti-goal, because seeded boards have one position per row and understate cost. **Run matrix.** Unshaped for bytes. Load and apply times follow 4b's trial counts. **Kind:** `payload`, extended with `moves` and `tombstones`; `timing` for load and apply. **Cost:** low to medium; seeding through a prepared replica is shared with the board-size rule. **Motivation:** Kleppmann et al. §4.2.4: "Performance and memory/disk usage quickly became a problem because CRDTs store all history" (pp. 171–173); Weidner and Kleppmann, Fugue §6.1, report save size and load time.

### 23. Many tabs on one device

**Setup.** One context, N tabs on the board, for N ∈ {1, 5, 6, 7, 8}. A second device B in its own context.

**Steps.** In each N, edit in tab 1 and in tab N. Record:

- whether tabs 1..N show both edits;
- whether B shows them;
- how many `EventSource` streams are open (from CDP `Network` events).

**Expected values.**

- Every tab opens its own stream (`examples/react/src/store.ts:14`; `event-stream.ts:22`) and sends POSTs on the same host and port (`sse-connector.ts:53`).
- Chromium's normal socket pool allows 6 sockets per group (`net/socket/client_socket_pool_manager.cc`, `g_max_sockets_per_group`). The HTML standard warns that clients with a per-server limit "might run into trouble when opening multiple pages from a site if each page has an EventSource" (#authoring-notes).
- Inference, to confirm with one run: from N = 6, six streams hold every socket. POSTs from every tab queue, and edits stop reaching B until a tab closes.
- Tabs still see each other's edits through `BroadcastChannel` (`broadcast-connector.ts:21-33`).
- With N = 7, the seventh tab's stream doesn't open at all, so its engine stays `connecting`.

**Principle.** Access across devices, collaboration. Attribution needs care.

- The limit is a platform rule for HTTP/1.1. The evaluated setup uses HTTP/1.1, because the proxy and the Node server speak plain HTTP.
- The per-tab connection is a design choice in the app and library. A leader tab elected through Web Locks could hold one stream for all tabs (#lock-managers: one lock manager per storage bucket).
- The deployed server may use HTTP/2. That would remove the effect, but the spec doesn't test the deployment, so the chapter must scope the finding to HTTP/1.1.
- Note: `.env.production` points the app at `/sync` on its own origin, so under HTTP/1.1 the streams would also compete with the app's own requests.

**Run matrix.** Unshaped. **Kind:** `functional`, with per-tab verdicts and the open-stream count. **Cost:** low. **Motivation:** HTML SSE authoring notes; MDN `EventSource` ("very low number (6)").

### 24. Two tabs and the stored copy

**Setup.** One context, two tabs on one board, both offline (sockets cut, as in `setOnline`).

**Steps.**

- **24a, natural timing.** Tab 1 sets T's status and tab 2 sets T's priority, as close together as Playwright allows. Close both tabs within 50 ms. Reopen one tab offline and read T.
- **24b, widened window.** As 24a, but an init script delays `BroadcastChannel.prototype.postMessage` by 500 ms in both tabs. This is fault injection, recorded as such, comparable to the proxy's stalls.

**Expected values.**

- Each tab writes its whole `boards` root with `put` and no read (`index-db.ts:22-38`). The last write wins in storage until a tab merges the other tab's broadcast and writes the merged root.
- 24b: the stored record lacks one of the two edits after reopening. Which one is lost depends on which `put` came last. Record it, don't predict it.
- 24a: probably both edits survive, because the window is a few milliseconds. Record the outcome over 30 trials.
- In memory, both tabs converge once the broadcast arrives, which scenario 9 already tests.

**Principle.** Offline operation (durability of local edits); collaboration within a device. This tests a claim of the thesis. Chapter 7 says a stale tab "can overwrite a status change made in another tab", and that "reading the current ticket, merging the edit and saving the result in one IndexedDB transaction avoids this race" ([web chapter][ch-web] l. 62-65). Goodstate doesn't do that read-merge-write. The test shows how wide the remaining window is. **Run matrix.** Unshaped. **Kind:** `functional`, with the lost edit named. **Cost:** medium. **Motivation:** the chapter's own claim; IndexedDB 3.0 #transaction-lifecycle; y-indexeddb's `testIdbConcurrentMerge` (two instances on one database).

### 25. Browser crash around the local commit

**Setup.** Persistent context, as in 2b. An init script wraps `IDBTransaction` to record, on the Node clock, when each `readwrite` transaction fires `complete`. This instrumentation is test-only.

**Steps.**

- **25a, time to durable.** On boards of 10, 1,000 and 10,000 tickets, measure from the input event (4a's start marker) to the `complete` event of the persistence write that carries the edit.
- **25b, crash after `complete`.** Edit, wait for `complete`, crash the browser with CDP `Browser.crash` (not `context.close()`, which is a graceful shutdown), relaunch on the same profile offline, and read the ticket.
- **25c, crash before `complete`.** As 25b, but crash immediately after the input event.

**Expected values.**

- The persistence engine writes the changed root on every change (`sync-engine.ts:55`, `index-db-connector.ts:42-46`). The transaction uses the default durability (`index-db-transaction.ts:7`). Chrome's default is `relaxed` since Chrome 121, which fires `complete` "after changes make it to the OS buffer" (Chrome blog). The spec says `relaxed` counts the commit "as soon as all outstanding changes have been written to the operating system" (#transaction-durability-hint).
- 25b: the edit survives, because a browser crash leaves OS buffers intact.
- 25c: the edit is lost. Chromium aborts uncommitted transactions when the connection is destroyed (`content/browser/indexed_db/instance/connection.cc`, `AbortTransactionsAndClose`). No partial root appears.
- 25a: grows with board size, because the whole root is cloned and written. Report the window as "edit visible but not yet durable". 4a measures only the first half of that window.

**Principle.** Offline operation, ownership. The introduction's "close the tab" question, and §2.3 of the essay. **Run matrix.** Unshaped; 25a uses 4b's trial counts. **Kind:** `timing`, with direction `local-durable`; `functional` for 25b–c. **Cost:** medium. **Motivation:** Jepsen's `lazyfs` (losing unsynced writes) and crash nemeses; the IndexedDB durability hint. Power loss can't be tested from Playwright (§5).

### 26. App update while a tab is open

**Setup.** Two production builds, N and N+1, served one after the other from the same origin. N+1 can be 15's "new" build. One context.

**Steps.**

1. Tab 1 runs N, goes offline and edits.
2. Serve N+1. Tab 2 opens online, so N+1's service worker installs.
3. Record `controllerchange` in tab 1, whether tab 1 reloads, and whether it can still navigate between routes offline.
4. Tab 1 goes online, edits again and syncs.
5. Close both tabs and reopen offline.

**Expected values.**

- vite-plugin-pwa forces `skipWaiting` and `clientsClaim` under `autoUpdate` (`dist/index.js:874-877`) and sets `cleanupOutdatedCaches: true` (`dist/index.js:835`). The new worker activates while tab 1 is open and claims it (SW #service-worker-global-scope-skipwaiting, #clients-claim).
- The app registers the worker through the plain `registerSW.js` script, which has no reload logic. Nothing under `src` imports `virtual:pwa-register`. So tab 1 keeps running N's code without reloading (vite-plugin-pwa docs, #automatic-reload: without the virtual module tabs "will not be reloaded").
- Tab 1's unsynced edit survives in memory and in IndexedDB.
- The build emits a second JS chunk (`devtools-*.js`). If tab 1 hadn't loaded it before the update, loading it offline afterwards may fail, because Workbox removes outdated precache entries ("remove those from the cache", workbox-precaching docs). The builder confirms whether that chunk loads lazily.
- If N+1 adds a root, tab 1's IndexedDB connection gets `versionchange`, closes and reopens (`index-db.ts:87-92`; `index-db-connector.ts:21-25,60-80`). Without an added root this path isn't exercised. Record which variant ran.
- After step 5 the device loads N+1. A device that comes online once can no longer load N.

**Principle.** Long-term access. The essay says users should be able to keep running an old version (§2.5), and the principles chapter repeats it ("keep a working version instead of being forced to accept every service-side upgrade", [principles][ch-principles] l. 73). `autoUpdate` does the opposite at the next load. This is an app configuration choice, not a platform limit: `registerType: 'prompt'` keeps the waiting worker until the user accepts. **Run matrix.** Unshaped. **Kind:** `functional`. **Cost:** medium to high. Serve the new build from a real server, because Playwright can't route updated SW script requests (Playwright service-worker docs, known limitations, #14711). **Motivation:** SW spec update algorithm; Chrome Workbox lifecycle doc ("This can break stuff like lazily-loaded subresources").

### 27. Invariants that need coordination

**Steps and expected values.**

- **27a, unique board names.** A and B, both offline, each create a board named "Sprint 1", then reconnect.
  - Expected: two boards named "Sprint 1" on both devices. Creation pushes a row with a fresh UUID and checks nothing (`board-form.tsx:43`). The RGA keeps both rows (`rga.ts:179-196`).
- **27b, display keys.** On the seeded 1,000- and 10,000-ticket boards, count tickets whose shown key `#xxxx` (the first 4 hex characters of the UUID, `ticket-key.ts:2-4`) equals another ticket's.
  - Expected by the birthday bound with 65,536 values: about n(n−1)/131,072 colliding pairs. That is about 7.6 pairs for n = 1,000 (P(any) ≈ 0.9995), and about 763 pairs for n = 10,000.
- **27c, shared preference.** A switches the language to Czech.
  - Expected: B's interface switches too. `language` is a root of the shared store (`examples/schema/src/index.ts:82`; `language-selector/index.tsx:20`; `use-language-sync.ts:9-12`).

**Principle.** Collaboration. These give the chapter observations that belong to the methodology's fourth attribution, "the need to coordinate shared state". The methodology's own example is a column limit that an offline device can't check ([methodology][ch-method] l. 37). 27a is the coordination case. 27b shows the app avoided sequential keys (which need coordination) at the cost of short keys that collide. 27c is an app modelling choice between shared and device-local state. **Run matrix.** Unshaped. **Kind:** `functional`; 27b records counts. **Cost:** low. **Motivation:** Kleppmann et al., move operation for trees, §3.5 (concurrent same-name creation "simply retains both"); Jepsen's `unique-ids` checker (`checker.clj:821`).

## 4. Extensions to existing scenarios

**2. Offline reopen**

- **2c, sign in offline.** See 19f. The session cookie lasts 365 days (`session.ts:5`), so 2a and 2b never reach the sign-in page. Signing out first tests that path too.

**4 and 7. Real-time and flapping connections**

- **Recoverable values.** Make every written title or priority a unique token per trial (Elle §3: unique written values make histories "recoverable"). A final value can then be traced to exactly one write. This adds two checks to 7's "every edit is present exactly once":
  - a garbage read: a value nobody wrote (Elle §6.1);
  - a lost update: an acknowledged write that is absent without a later write explaining it.
- **Flapping.** In B, have the `MutationObserver` also record any ticket that leaves the DOM and comes back during a reconnect merge. Jepsen's `set-full` reports this per element: present, absent, present (`checker.clj:617`). Expected: never, because merge only grows the row set (`rga.ts:179-196`).

**5. Same-field conflicts**

- **5c, reorder next to a concurrently moved card.** A drags Y to just after X, while B, offline, moves X to another place in the same column.
  - Expected: Y stays where X used to be, not next to X: "A row inserted after a row that another replica moved at the same time stays where the moved row used to be" (ADR-36, Consequences).
  - Report it as a documented anomaly. The existing `board-drag.spec.ts:106` covers concurrent reorders, but not this anchor case.
- **5d, concurrent moves of one card.** A and B move the same card to different positions in one column.
  - Expected: exactly one copy, at the position with the greater stamp (`rga.ts:282`; ADR-36). This is Kleppmann's duplicate-on-concurrent-move anomaly (PaPoC 2020 §2), which Goodstate is designed to avoid.

**6. Delete versus edit**

- **6a, board deleted while tickets are added.** A deletes a board (`board-card/index.tsx:51`), while B, offline, adds three tickets to it and edits two.
  - Expected: the board and all of B's work are gone on both devices after reconnect. No ticket is orphaned.
  - A B-side export taken before reconnect still contains them (10). This shows the blast radius of permanent deletion (ADR-19).

**9. Two tabs**

- After both tabs settle, also read the IndexedDB record and check it holds both edits. 24 covers the window before they settle.

**11. Import**

- **11c, restore after deletion.**
  1. Export.
  2. Delete ticket T and let it sync.
  3. Import the export on the same device.
  - Expected: T stays deleted. Import merges, tombstones win (`rga.ts:82,184,265`), and ADR-42 says import "can't undo edits or deletions made after the export".
  - This tests the chapter's statement that recovery from accidental deletion "requires a backup" ([web chapter][ch-web] l. 97-99): with this backup, recovery works only into an origin that never received the deletion (11a).
- **11d, new export into old app.** Import an export from 15's new build (which has the `review` literal) into the old build.
  - Expected: `BackupSchemaMismatchError`, and the UI state "mismatched" (`backup.ts:76-80`; `export-import/index.tsx:40-41`).
  - Contrast with sync, which accepts the same value (20c, 15e).
- **11e, switch to a self-run server.** Build the app with `VITE_REMOTE_URL` pointing at a second server instance, import the export, and join a second device through that server.
  - Expected: collaboration continues.
  - Record that switching servers requires a rebuild, because the URL is fixed at build time (`examples/react/src/store.ts:14`, `.env.test:1`). Users can't point the app at another server themselves.

**13. Stalls**

- **Expected behaviour for the protocol** (the spec asks the builder to write it).
  - The client has no read timeout or heartbeat check. `event-stream.ts:21-57` reacts only to `error` with `readyState === CLOSED`.
  - The server writes a `: ping` comment every 5 s (`server.ts:9,42`), but nothing in the client reads it.
  - Expected: A never notices a silent stall. Events queued during the stall arrive when forwarding resumes.
- **13b, stall before the first event.** Stall A's new stream right after it connects: after `reconnect()`, or on page load.
  - Expected: the engine stays `connecting`. `reconnect()` and `retry()` are ignored while connecting (`session.ts:140-145`; `sync-engine.ts:121-127`), and edits made meanwhile aren't pushed until the first event arrives (`sync-engine.ts:52-56`).
  - ADR-15 states the permanent form: "If a server accepts the stream but never sends the first event, the engine stays connecting and doesn't push."
  - Run under the slowest profile, as 13.

**14. Clock skew**

- **14d expected value.** `receive` is called on every decode (`lww-register.ts:80`, `rga.ts:236`), so the expected window is about zero once B has merged A's edit. ADR-21 confirms: "Time.receive already moves that clock forward whenever an LWWRegister or RGA entry is decoded".
- **14e, restart after a skewed edit.** After A's fast-clock edit has synced to B, restart B's browser offline (persistent context) and edit the same title.
  - Expected: B's edit wins, because loading from IndexedDB decodes and so advances the clock before the user can edit.
  - ADR-21 attaches a condition: "That holds as long as the app waits for loading to finish." The app doesn't gate edits on loading (`examples/react/src/store.ts:30`), so the builder records whether the board was visible before the stored state merged.
- **14f, far-future clock.** Add 21c's year-275760 case, or a +10-year skew, to show poisoning in the app. 21 covers the library level.

**15. Mixed versions**

- **15c expected value.** A field the old client never wrote doesn't come through as absent. `conform` fills every declared field the remote lacks with the schema default stamped at the epoch (`map-reconciler.ts:60-62`). So the new client shows the default (`0` or `""`), and any later write wins over it.
- **15e expected value.** No check rejects `review`. The value merges (`register-reconciler.ts:26-28`), survives on the server, and makes the old client's board throw in `groupByStatus` (`board-columns.ts:19`). See 20c.
- **15f, changed field type.** If the new build changes a field's type (for example a string to an array), each side keeps its own entity.
  - `GMap.merge` ignores kind mismatches (`g-map.ts:85`), and `conform` replaces a mismatched declared field with a default at the epoch, so the other side's value is dropped there (`map-reconciler.ts:51-62`).
  - ADR-35 lists this as accepted ("Two replicas that hold different kinds under one name stay unmerged"). The test records it as a limitation of schema evolution.

**16. Property tests.** These extra properties and operations are low cost once the generators exist.

- **No lost creations** (Jepsen `set`/`set-full`). Every ticket a replica created and no replica deleted is present on every replica at the end. Without this, two replicas that lost the same creation pass, which is exactly the spec's anti-goal "Checking only that sessions agree".
- **No fabricated values** (Elle "garbage reads"). With unique values per write, every final field value equals some written value or the schema default.
- **Replica restart as an operation.** A replica re-encodes its state, starts with a fresh identity and its own physical clock, and decodes the state again. This is what a page reload does under ADR-21.
  - The properties must still hold.
  - A write after the restart must outrank everything the replica loaded, because decode advanced the clock (ADR-21).
- **Corrupted batch is atomic** (prior note §2.1 C8). Deliver a batch with one malformed entry. `merge` throws, and the replica's `encode()` and snapshot are unchanged (`store.ts:100`).
- **Equal stamps.** Force some writes on two replicas to the same physical time and counter. The winner must be the same on every replica, decided by replica id (`time.ts:57-65`; ADR-09).
- **Contiguous runs** (Kleppmann et al., PaPoC 2019; Fugue). When two replicas each insert several rows at one anchor concurrently, check whether each replica's rows stay contiguous.
  - Expected: forward runs stay contiguous, but backward runs can interleave. ADR-36 accepts this ("Concurrent backward runs can interleave"). Fugue Table 1 lists RGA as forward-non-interleaving but not backward. Weidner and Kleppmann note the case worsens "with ephemeral replica IDs, such as a web application that generates a fresh ID for every browser tab refresh". Goodstate does exactly that (ADR-21).
  - Report the frequency rather than fail the run.
- **Convergence at intermediate points** (Gomes et al. 2017 §4.4, "at every step"). After each delivery, any two replicas that have merged the same set of states hold equal state.

**Payload size**

- **All boards travel.** Add a variant with 10 tickets on the edited board and 10,000 on another board.
  - Expected bytes are close to the 10,010-ticket case, because the change unit is the `boards` root (`store.ts:156-163`; `examples/schema/src/index.ts:81`). ADR-36 (replicate) says "Editing one ticket sends the encoded boards entry".
  - The spec's phrase "how sync payload size grows with the board" should read "with all boards".
- **Echo and redundancy.** With three devices connected, count, per edit, the upload from the editor and the upload each other device sends back after merging. ADR-18 l. 48: "engines push the merged field back"; ADR-22: "about n uploads and n downloads".
  - Report the redundancy ratio: bytes received that the receiver already had, over all bytes received (Enes et al. ICDE 2019, "back-propagation").
- **One large field.** Add a ticket with a 1 MB description. Every later edit to any ticket on any board then carries that megabyte.

**Evidence per principle.** If the candidates are adopted, the table would gain:

| Principle             | Added evidence         |
| --------------------- | ---------------------- |
| Responsiveness        | 22, 25a                |
| Access across devices | 23, 17                 |
| Offline operation     | 19f, 24, 25            |
| Collaboration         | 18, 21, 27, 5c–d, 6a   |
| Long-term access      | 17, 20e, 22, 26, 11c–e |
| Security and privacy  | 19a–e, 20, 21c         |
| Ownership and control | 17, 11c, 11e           |

## 5. Considered and out of scope

| Candidate                                                                                                                                                       | Why not                                                                                                                                                                                                                                                                              | Spec text it hits                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Clearing site data or eviction after offline edits (Kleppmann et al. §3.2.1; Storage #management, #storage-pressure; IndexedDB forced close #connection-closed) | Non-goal                                                                                                                                                                                                                                                                             | "Clearing site data, storage quota exhaustion, frozen or discarded tabs, and whether the browser grants persistent storage (`navigator.storage.persist()`)." |
| Silent persistence failure after a failed `put` (the persistence engine's errors have no listener in `examples/react/src/store.ts`)                             | The realistic trigger is quota (Storage #usage-and-quota)                                                                                                                                                                                                                            | Same non-goal ("storage quota exhaustion")                                                                                                                   |
| Back/forward cache restore with an open stream (`pageshow.persisted`)                                                                                           | Chrome's Page Lifecycle documentation treats pages in the back/forward cache as frozen (#states). If Petr reads the non-goal as covering only tab freezing, this becomes a cheap test: navigate away and back, and record `notRestoredReasons` and whether the stream still delivers | "frozen or discarded tabs"                                                                                                                                   |
| Process pause (Jepsen `hammer-time`, SIGSTOP) of a tab                                                                                                          | The browser equivalent is a frozen page                                                                                                                                                                                                                                              | "frozen or discarded tabs"                                                                                                                                   |
| `persist()` grant behaviour                                                                                                                                     | Non-goal                                                                                                                                                                                                                                                                             | "whether the browser grants persistent storage (`navigator.storage.persist()`)"                                                                              |
| Power loss after `relaxed` commit (#transaction-durability-hint note)                                                                                           | Not testable from Playwright; can be argued from the specification                                                                                                                                                                                                                   | None; infeasible                                                                                                                                             |
| Mixed library versions: old encoding against new (ADR-19, ADR-35, ADR-36 hard cut-overs; Automerge's `v1_compat_test`; Yjs `compatibility.tests.js`)            | The spec deliberately uses one commit                                                                                                                                                                                                                                                | "older commits aren't used, because before production the encoding was allowed to change incompatibly, per ADR-19"                                           |
| Golden-file fixtures and decoder fuzzing beyond 20                                                                                                              | Valuable as library hardening, but bears on implementation quality more than the research question                                                                                                                                                                                   | "Merge-time benchmarks and developer-experience measures. They bear on the library's design objectives, not the research question."                          |
| Differential tests against Automerge or Yjs; trace-replay benchmarks (Fugue §6.1)                                                                               | Comparison with other libraries                                                                                                                                                                                                                                                      | "A feature matrix against other libraries" and "Comparing performance with another library"                                                                  |
| Confirming 19a–c and 23 on the Cloudflare deployment                                                                                                            | Deployment                                                                                                                                                                                                                                                                           | "Testing on real devices or against the deployed Cloudflare server."                                                                                         |
| Firefox's stream handling, which ADR-17 notes closes for good on network errors                                                                                 | Other browsers                                                                                                                                                                                                                                                                       | "Testing browsers other than Chromium."                                                                                                                      |
| Linearizability checking (Knossos)                                                                                                                              | Goodstate promises strong eventual consistency, not linearizability; a negative result would be expected by design                                                                                                                                                                   | None; wrong model                                                                                                                                            |
| Revoking a collaborator's access (Kleppmann et al. §4.3.2)                                                                                                      | There is no access control to revoke (19). The finding is 19's                                                                                                                                                                                                                       | None; not applicable                                                                                                                                         |
| Session expiry while offline                                                                                                                                    | No server session exists; the cookie lasts 365 days (`session.ts:5`)                                                                                                                                                                                                                 | None; not applicable                                                                                                                                         |
| Outbox ordering across batches                                                                                                                                  | State-based merge is order-insensitive (ADR-36 replicate), and 16's random delivery covers reordering                                                                                                                                                                                | None; covered by 16                                                                                                                                          |
| Implementing a leader tab, read-merge-write, signature checks or value validation                                                                               | Fixes, not tests. The spec reports failures rather than fixing them silently                                                                                                                                                                                                         | Anti-goal "A showcase. Tests chosen to pass …"                                                                                                               |

## 6. Ranking

Ranked by evidence for the research question per unit of effort:

1. **19, who can read and write.** Low cost. It gives the empty "Security and privacy" row observed evidence instead of analysis alone, and supports a defensible "does not meet" with attribution to the example app.
2. **16 extensions, mainly no lost creations and replica restart.** Low cost once the generators exist. They close the anti-goal gap in the property tests and model reloads as ADR-21 describes them.
3. **17, server loses its state.** Low cost. It is the cleanest demonstration that the server is a replaceable replica, which is the core local-first claim for long-term access and ownership.
4. **Payload extensions: all boards, echo, large field.** Low cost. They correct how the payload result will be read: the unit is every board, and every client sends it back.
5. **20, schema-invalid entries.** Low cost. It answers 15e's open expectation from code and adds an integrity finding with a clear attribution.
6. **22, history growth.** Low to medium cost. It is the failure Kleppmann et al. found in their own prototypes, and it keeps the size results from resting only on freshly seeded boards.
7. **27, coordination invariants.** Low cost. It supplies the "need to coordinate" attribution that no current scenario produces.
8. **21, clock poisoning and overflow.** Low cost at library level. It turns ADR-21's known limitation into a measured one and qualifies ADR-21's "practically unreachable".
9. **11c–e import extensions.** Low cost. They test the restore and server-switch parts of ownership.
10. **24, two tabs and the stored copy.** Medium cost. It tests a specific claim in Chapter 7.
11. **23, many tabs.** Low cost, but its expected value is an inference to confirm with one run, and the finding is limited to HTTP/1.1.
12. **25, crash around the local commit.** Medium cost. It gives a concrete "visible but not yet durable" window.
13. **18, indeterminate pushes.** Low to medium cost. It partly overlaps 7 and the existing `devices.spec.ts:52`.
14. **26, app update.** Medium to high cost. It is the only test of the "keep running the old version" part of long-term access.

## 7. Sources

**This repository** at `60788ef4`:

- Spec and notes: the [evaluation design][spec]; the [SDR evaluation note][sdr-note] §§5.3, 7, 8; the [SDR review][sdr-review] §5; the [prior note][prior] §§2.1–2.4, 5 (in the `goodstate-evaluation` worktree).
- Thesis chapters: [web platform][ch-web], [principles][ch-principles], [methodology][ch-method].
- Decisions: ADR-09, 15, 16, 17, 18, 19, 21, 22, 35, 36 (both), 42 in [`docs/decisions`][adrs].
- Goodstate code:
  - `packages/time/src/{global-time,time}.ts`
  - `packages/entities/src/kinds/{lww-register,g-map,rga}.ts`
  - `packages/store/src/store.ts`, `reconciliation/*.ts`, `projections/register-projector.ts`
  - `packages/sync-engine/src/{sync-engine,session,outbox}.ts`
  - `packages/sse-connector/src/{sse-connector,event-stream}.ts`
  - `packages/indexdb-connector/src/*.ts`
  - `packages/broadcast-connector/src/broadcast-connector.ts`
  - `packages/backup/src/backup.ts`
- Example app, server and tests:
  - `examples/server/src/{index,server,worker}.ts`
  - `examples/schema/src/index.ts`
  - `examples/react/src/store.ts`, `features/authentication/*.ts`, `features/board/{board-columns,ticket-key}.ts`
  - `examples/react/vite.config.ts`, `.env.*`
  - `examples/react/e2e/{fixtures,devices.spec,board-drag.spec}.ts`
- Installed dependency source: hono 4.13.19 `dist/middleware/cors/index.js`; vite-plugin-pwa 2.0.0 `dist/index.js`.

**Local-first and CRDT literature:**

- Kleppmann, Wiggins, van Hardenberg, McGranaghan, "Local-first software: you own your data, in spite of the cloud", Onward! 2019, pp. 154–178, doi:10.1145/3359591.3359737, [PDF][lfs]: §2 (pp. 155–161), Table 1 (p. 162), §3.2.1 (p. 165), §4.1 (p. 168), §4.2.4 (pp. 171–173), §§4.3.1–4.3.4 (pp. 173–175).
- Gomes, Kleppmann, Mulligan, Beresford, "Verifying strong eventual consistency in distributed systems", PACMPL 1 (OOPSLA), 2017, doi:10.1145/3133933, [arXiv:1707.01747][gomes]: §§4.4, 5, 6.3.
- Kleppmann, Gomes, Mulligan, Beresford, "Interleaving anomalies in collaborative text editors", PaPoC 2019, doi:10.1145/3301419.3323972, [PDF][interleaving]: §§2–3.
- Kleppmann, "Moving elements in list CRDTs", PaPoC 2020, doi:10.1145/3380787.3393677, [PDF][list-move]: §§2–4.
- Kleppmann, Mulligan, Gomes, Beresford, "A highly-available move operation for replicated trees", IEEE TPDS 33(7), doi:10.1109/TPDS.2021.3118603, [PDF][move-op]: §§2.1–2.2, 3.5–3.7.
- Weidner, Kleppmann, "The Art of the Fugue: Minimizing Interleaving in Collaborative Text Editing", [arXiv:2305.00583][fugue] v2: Table 1, §2.2, §6.1.
- Kulkarni, Demirbas, Madeppa, Avva, Leone, "Logical Physical Clocks and Consistent Snapshots in Globally Distributed Databases", University at Buffalo TR 2014-04, [PDF][hlc]: §§4.1–4.2.
- Enes, Almeida, Baquero, Leitão, "Efficient Synchronization of State-based CRDTs", ICDE 2019, [arXiv:1803.02750][enes].
- Zeller, Bieniusa, Poetzsch-Heffter, "Formal Specification and Verification of CRDTs", FORTE 2014, doi:10.1007/978-3-662-43613-4_3, [HAL][zeller]: §§5.1, 5.3.
- Nagar, Jagannathan, "Automated Parameterized Verification of CRDTs", CAV 2019, [arXiv:1905.05684][nagar]: §5.

**Testing practice:**

- Kingsbury, Alvaro, "Elle: Inferring Isolation Anomalies from Experimental Observations", [arXiv:2003.10554][elle]: §§2, 3, 6.1, 7.
- Jepsen at `b44e6fe`:
  - [`checker.clj`][jepsen-checker]: `set` l. 382, `set-full` l. 617, `unique-ids` l. 821.
  - [`nemesis.clj`][jepsen-nemesis] and [`nemesis/time.clj`][jepsen-time]: `bump-time!` l. 72, `strobe-time!` l. 78.
  - [`lazyfs.clj`][jepsen-lazyfs].
- Knossos at `304dc31`, [README][knossos].
- Kingsbury's blog posts (not peer reviewed; used only for failure classes): ["Jepsen: Riak"][aphyr-riak] (2013), ["The trouble with timestamps"][aphyr-ts] (2013).
- Automerge at `72e5442` (`js/automerge-3.6.0-alpha.1`):
  - [`javascript/test/sync_test.ts`][am-sync] l. 417, 459;
  - [`rust/automerge/tests/test.rs`][am-test] l. 2288;
  - [`rust/automerge/src/sync/v1_compat_test/mod.rs`][am-v1].
- Yjs `v13.6.33`: [`tests/testHelper.js`][yjs-helper] (`TestConnector` l. 146, `compare` l. 309, `applyRandomTests` l. 429), `tests/compatibility.tests.js`.
- y-indexeddb at `ff468b5`: [`tests/y-indexeddb.tests.js`][yidb] (`testIdbConcurrentMerge`).
- Riak DT at `c2a3e1b`: [`eqc/crdt_statem_eqc.erl`][riak-eqc], `src/riak_dt_orswot.erl` (`present_but_removed_test`).
- Riak KV, ["Object Deletion"][riak-delete].

**Browser platform:**

- IndexedDB 3.0: [#transaction-durability-hint][idb-dur], [#handling-versionchange][idb-vc], [#open-a-database-connection][idb-open], [#transaction-lifecycle][idb-life], [#connection-closed][idb-closed].
- Chrome for Developers, ["IndexedDB durability mode now defaults to relaxed"][chrome-relaxed] (Chrome 121).
- Chromium [`content/browser/indexed_db/instance/connection.cc`][cr-idb-conn]; [`net/socket/client_socket_pool_manager.cc`][cr-pool] (both at `main`, 2026-12-16).
- Storage Standard: [#buckets][storage-buckets], [#management][storage-mgmt], [#storage-pressure][storage-pressure], [#usage-and-quota][storage-quota], [#persistence][storage-persist].
- Service Workers: [#update-algorithm][sw-update], [#try-activate-algorithm][sw-activate], [#service-worker-global-scope-skipwaiting][sw-skip], [#clients-claim][sw-claim].
- Chrome for Developers, [Workbox service worker lifecycle][wb-lifecycle] and [workbox-precaching][wb-precache].
- vite-plugin-pwa, ["Automatic reload"][vpwa-auto] and ["Auto registration"][vpwa-register].
- HTML Standard: [server-sent events, #authoring-notes][sse-notes], [#reestablish-the-connection][sse-reconnect], [#fail-the-connection][sse-fail], [#concept-event-stream-reconnection-time][sse-time]; [BroadcastChannel][bc]; [`navigator.onLine`][online].
- MDN, [`EventSource`][mdn-es] (secondary; connection limit).
- Web Locks, [#lock-managers][locks].
- Chrome for Developers, [Page Lifecycle API, #states][lifecycle]; web.dev, [bfcache][bfcache].
- WebAuthn Level 3, [§13.4.3 Cryptographic Challenges][webauthn-challenge].
- Playwright 1.65.1 docs: [service workers, known limitations][pw-sw-limits]; [`BrowserContext.route`][pw-route]; CDP [`browser_protocol.json`][cdp] (`Browser.crash`, `IndexedDB.requestData`).

**Not verified:**

- Whether separate Playwright contexts have separate socket pools. 23 uses tabs in one context, so it doesn't depend on this.
- The Chromium time and buffer limits for evicting a back/forward-cached page with an open stream.
- Whether 20d's object title throws in the component that renders it, and what the router's default error boundary shows.
- Whether the server's merge path never calls `Time.now()` (21c).
- Whether `devtools-*.js` loads lazily (26).
- The Elle PVLDB volume and issue (I read the arXiv text).
- The Cassandra tombstone documentation. Its site refused automated access, so it is not cited.

[spec]: ../../superpowers/specs/2026-12-16-thesis-evaluation-design.md
[sdr-note]: evaluating-goodstate-under-sdr.md
[sdr-review]: ../../thesis-sdr-review.md
[prior]: ../../../../goodstate-evaluation/docs/notes/research/evaluation-methods.md
[ch-web]: ../../thesis/chapters/local-first-architecture-on-the-web.tex
[ch-principles]: ../../thesis/chapters/key-principles-of-local-first-software.tex
[ch-method]: ../../thesis/chapters/research-methodology.tex
[adrs]: ../../decisions
[lfs]: https://martin.kleppmann.com/papers/local-first.pdf
[gomes]: https://arxiv.org/abs/1707.01747
[interleaving]: https://martin.kleppmann.com/papers/interleaving-papoc19.pdf
[list-move]: https://martin.kleppmann.com/papers/list-move-papoc20.pdf
[move-op]: https://martin.kleppmann.com/papers/move-op.pdf
[fugue]: https://arxiv.org/abs/2305.00583
[hlc]: https://cse.buffalo.edu/tech-reports/2014-04.pdf
[enes]: https://arxiv.org/abs/1803.02750
[zeller]: https://inria.hal.science/hal-01398007/document
[nagar]: https://arxiv.org/abs/1905.05684
[elle]: https://arxiv.org/abs/2003.10554
[jepsen-checker]: https://github.com/jepsen-io/jepsen/blob/b44e6fe7ebec064221663b5d7d93eb53e0296fbf/jepsen/src/jepsen/checker.clj
[jepsen-nemesis]: https://github.com/jepsen-io/jepsen/blob/b44e6fe7ebec064221663b5d7d93eb53e0296fbf/jepsen/src/jepsen/nemesis.clj
[jepsen-time]: https://github.com/jepsen-io/jepsen/blob/b44e6fe7ebec064221663b5d7d93eb53e0296fbf/jepsen/src/jepsen/nemesis/time.clj
[jepsen-lazyfs]: https://github.com/jepsen-io/jepsen/blob/b44e6fe7ebec064221663b5d7d93eb53e0296fbf/jepsen/src/jepsen/lazyfs.clj
[knossos]: https://github.com/jepsen-io/knossos/blob/304dc31d66e17a7d7280a299a659ec01821480d1/README.md
[aphyr-riak]: https://aphyr.com/posts/285-jepsen-riak
[aphyr-ts]: https://aphyr.com/posts/299-the-trouble-with-timestamps
[am-sync]: https://github.com/automerge/automerge/blob/72e54425ae250a2a5be26b879e888532b9f73fc3/javascript/test/sync_test.ts
[am-test]: https://github.com/automerge/automerge/blob/72e54425ae250a2a5be26b879e888532b9f73fc3/rust/automerge/tests/test.rs
[am-v1]: https://github.com/automerge/automerge/blob/72e54425ae250a2a5be26b879e888532b9f73fc3/rust/automerge/src/sync/v1_compat_test/mod.rs
[yjs-helper]: https://github.com/yjs/yjs/blob/v13.6.33/tests/testHelper.js
[yidb]: https://github.com/yjs/y-indexeddb/blob/ff468b5e9cb329165d7db7a9a9c4cf948aee5f5f/tests/y-indexeddb.tests.js
[riak-eqc]: https://github.com/basho/riak_dt/blob/c2a3e1b8e3bc6f586f181558396683137ebe8c87/eqc/crdt_statem_eqc.erl
[riak-delete]: https://docs.riak.com/riak/kv/latest/using/reference/object-deletion/index.html
[idb-dur]: https://w3c.github.io/IndexedDB/#transaction-durability-hint
[idb-vc]: https://w3c.github.io/IndexedDB/#handling-versionchange
[idb-open]: https://w3c.github.io/IndexedDB/#open-a-database-connection
[idb-life]: https://w3c.github.io/IndexedDB/#transaction-lifecycle
[idb-closed]: https://w3c.github.io/IndexedDB/#connection-closed
[chrome-relaxed]: https://developer.chrome.com/blog/indexeddb-durability-mode-now-defaults-to-relaxed
[cr-idb-conn]: https://github.com/chromium/chromium/blob/main/content/browser/indexed_db/instance/connection.cc
[cr-pool]: https://github.com/chromium/chromium/blob/main/net/socket/client_socket_pool_manager.cc
[storage-buckets]: https://storage.spec.whatwg.org/#buckets
[storage-mgmt]: https://storage.spec.whatwg.org/#management
[storage-pressure]: https://storage.spec.whatwg.org/#storage-pressure
[storage-quota]: https://storage.spec.whatwg.org/#usage-and-quota
[storage-persist]: https://storage.spec.whatwg.org/#persistence
[sw-update]: https://w3c.github.io/ServiceWorker/#update-algorithm
[sw-activate]: https://w3c.github.io/ServiceWorker/#try-activate-algorithm
[sw-skip]: https://w3c.github.io/ServiceWorker/#service-worker-global-scope-skipwaiting
[sw-claim]: https://w3c.github.io/ServiceWorker/#clients-claim
[wb-lifecycle]: https://developer.chrome.com/docs/workbox/service-worker-lifecycle
[wb-precache]: https://developer.chrome.com/docs/workbox/modules/workbox-precaching
[vpwa-auto]: https://vite-pwa-org.netlify.app/guide/auto-update.html#automatic-reload
[vpwa-register]: https://vite-pwa-org.netlify.app/guide/register-service-worker.html#auto-registration
[sse-notes]: https://html.spec.whatwg.org/multipage/server-sent-events.html#authoring-notes
[sse-reconnect]: https://html.spec.whatwg.org/multipage/server-sent-events.html#reestablish-the-connection
[sse-fail]: https://html.spec.whatwg.org/multipage/server-sent-events.html#fail-the-connection
[sse-time]: https://html.spec.whatwg.org/multipage/server-sent-events.html#concept-event-stream-reconnection-time
[bc]: https://html.spec.whatwg.org/multipage/web-messaging.html#broadcasting-to-other-browsing-contexts
[online]: https://html.spec.whatwg.org/multipage/system-state.html#navigator.online
[mdn-es]: https://developer.mozilla.org/en-US/docs/Web/API/EventSource
[locks]: https://w3c.github.io/web-locks/#lock-managers
[lifecycle]: https://developer.chrome.com/docs/web-platform/page-lifecycle-api#states
[bfcache]: https://web.dev/articles/bfcache
[webauthn-challenge]: https://www.w3.org/TR/webauthn-3/#sctn-cryptographic-challenges
[pw-sw-limits]: https://playwright.dev/docs/service-workers#known-limitations
[pw-route]: https://playwright.dev/docs/api/class-browsercontext#browser-context-route
[cdp]: https://github.com/ChromeDevTools/devtools-protocol/blob/master/json/browser_protocol.json
