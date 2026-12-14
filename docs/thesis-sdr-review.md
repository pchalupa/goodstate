# How well the thesis follows Systems Development Research

Review of the working draft on 2026-12-14, after adding the [Introduction](thesis/chapters/introduction.tex) and [Research Methodology](thesis/chapters/research-methodology.tex). Chapter numbers refer to the [current draft](thesis/main.tex). This updates the assessment in [§9 of the SDR research note](notes/research/systems-development-research.md#9-mapping-sdr-and-dsr-onto-this-thesis-the-notes-own-analysis), which predates both chapters.

> How can local-first architecture be applied to web applications, and to what extent can such applications fulfil the principles of local-first software?

The thesis answers the first part more fully than the second. It explains how Goodstate works and shows two users editing a ticket independently. The main gaps are why particular designs were chosen, how the application performs against the stated requirements and what other developers can learn from the results.

## Assessment against Figure 1 in §1.1

The assessment uses the [five steps as applied to Goodstate](thesis/figures/systems-development-research.tex) and the research issues in Nunamaker, Chen and Purdin (1990, pp. 98–101), [summarized in the research note](notes/research/systems-development-research.md#3-the-five-step-process-and-its-research-issues).

| Research step | Coverage in the thesis | Main remaining work |
| --- | --- | --- |
| 1. Construct a conceptual framework | Well covered by the Introduction and Chapters 1–6 | Explain the browser capabilities and constraints relevant to the research question. |
| 2. Develop a system architecture | Well covered in §8.2 | Connect the division of responsibilities to explicit design objectives. |
| 3. Analyse and design the system | Partly covered in §§8.1–8.5 | Compare alternatives and explain their costs and benefits. |
| 4. Build the prototype system | Well covered in Chapters 7–8 | Show what the author learned by building and revising the system. |
| 5. Observe and evaluate the system | One observed scenario in Chapter 7; evaluation planned in §1.2 | Run the evaluation, report the findings and answer both parts of the research question. |

## 1. Connect the conceptual framework to the web platform

The introduction grounds the research question in Kleppmann et al.'s doubts about web applications. [Chapter 2](thesis/chapters/key-principles-of-local-first-software.tex) defines the seven principles, [Chapter 3](thesis/chapters/comparison-with-three-layered-architecture.tex) establishes the server-centred baseline, and Chapters 4–6 explain consistency, replication and conflict resolution. The theoretical chapters say relatively little about the browser itself.

Add **Local-First Architecture on the Web** after the CRDT chapter. Use the opening example to organize the discussion:

- **Can the user save an edit offline?** Explain IndexedDB, when a write becomes persistent and what happens if the tab closes before the write completes.
- **Can the user reopen the board offline?** Explain how a service worker makes application resources available. Storing the board and loading the software that reads it are separate requirements.
- **Can the application resume synchronization?** Cover browser lifecycle, suspended tabs and the limits of background execution.
- **Can the user retain and control the data?** Explain origin boundaries, storage persistence, eviction, clearing site data and the role of export and backup.

Qualify the claim in [§8.2](thesis/chapters/design-and-implementation-of-goodstate.tex) that IndexedDB lets the client reopen the board without the server. IndexedDB can restore the board once the application loads. Explain what loads the application and verify that behaviour in the deployed build.

## 2. State the design objectives

The container and component diagrams in §8.2 explain how the store, sync engines, connectors and server work together. Keep them. Before describing the architecture, briefly state what the design should achieve:

- Allow local reads and writes independently of network availability.
- Keep local persistence independent of remote synchronization.
- Let replicas accept edits independently and preserve compatible concurrent changes.
- Allow applications to combine storage and communication mechanisms without changing editing logic.
- Let developers edit ordinary TypeScript objects and arrays.

Distinguish these library design objectives from the three functional requirements for the Kanban application. For example, the code in §8.1 can demonstrate how developers edit a ticket without selecting a CRDT. It cannot establish how easy developers find the API to use.

## 3. Explain why Goodstate uses this design

Figure 1 promises a comparison of ways to represent tickets, merge concurrent edits and exchange state. Chapter 8 mostly describes the selected solutions. Integrate four or five decisions into the relevant subsections. For each, explain the problem, alternatives, reason for the choice and cost of the chosen design.

| Where | Decision to explain | Starting point |
| --- | --- | --- |
| §8.1 | Schema-driven TypeScript values versus exposing CRDTs directly to application code | The ticket schema, query and mutation examples |
| §8.2 | Persistence inside the store versus independently attached sync engines | [ADR-13](decisions/ADR-13-attach-persistence-and-sync-from-outside-the-store.md) |
| §8.2 | A server that stores and forwards incoming state versus a server that merges it | [ADR-22](decisions/ADR-22-make-servers-merging-replicas.md) |
| §8.3 | Replacing a ticket as a whole versus merging individual fields; preserving fields unknown to an older client | Chapter 3's concurrent edits and [ADR-35](decisions/ADR-35-merge-maps-as-grow-only-maps.md) |
| §8.4 | Exchanging state versus sending operations | [§6.1](thesis/chapters/conflict-free-replicated-data-types.tex) and the reconnect example in §8.4 |

For example, exchanging state lets a returning replica catch up without replaying every intermediate edit. The cost is that changing one ticket can transmit the entire encoded `boards` entry. This connects the replication model to a concrete consequence of Goodstate's design.

Use the decision records for alternatives the author actually considered. Present other comparisons as analysis of the finished design. If more examples are needed, the records also cover [connectors](decisions/ADR-27-compose-sync-engines-from-connectors.md) and [collection ordering](decisions/ADR-03-use-rga-for-collection-row-order.md).

## 4. Show what building the system taught the author

The [Kanban demonstration](thesis/chapters/a-local-first-kanban-board.tex) and the [implementation chapter](thesis/chapters/design-and-implementation-of-goodstate.tex) establish that the prototype exists. The return arrows in Figure 1 give the thesis a place to explain what changed during development and why.

§8.2 now explains why the server became a merging replica. An older copy arriving last could replace newer server state and leave newly connected clients with an outdated board. Two further examples fit the existing chapter:

- **Initialization and recovery (§8.2, ADR-13).** When the store owned persistence, it had to coordinate restoration with incoming writes. Separating the engines changed who was responsible for that coordination.
- **Schema changes (§8.3, ADR-35).** An older client could discard fields it did not recognize. Explain how retaining fields during merge while exposing only declared fields to application code addresses the problem. State the compatibility limits of the change.

These examples can also serve as the design comparisons in step 3. There is no need to repeat them in a separate account of development.

## 5. Complete the evaluation

Add **Evaluation** after the Goodstate chapter. Chapter 7 already records the outcome of concurrent status and priority edits in two browser sessions. Refer back to that observation and report the additional evidence promised in §1.2.

### Environment and testing strategy

Record the application revision, build mode, browser versions, device or browser context setup, server configuration, network conditions, trial counts and how the observations were collected. Use isolated browser contexts so that shared IndexedDB storage or a broadcast channel cannot bypass the remote connection being tested.

The repository contains useful starting points:

- [Device tests](../examples/react/e2e/devices.spec.ts) cover propagation to a second device, initial synchronization and recovery from failed uploads.
- [Board drag tests](../examples/react/e2e/board-drag.spec.ts) cover concurrent reordering while one device is offline and check the final order after reconnection.
- [Playwright configuration](../examples/react/playwright.config.ts) uses Chromium and a Vite test server. Check offline reopening separately against the production build.

The tests were inspected, not run, for this review. Their existence does not establish a result.

### Functional evaluation

| Requirement | Evidence to collect |
| --- | --- |
| Offline operation | Disconnect, edit, continue working, close the tab after the local save and reopen offline. Record separately whether the application loads and the edit survives. |
| Automatic synchronization | Change status and priority independently, reconnect without refreshing and check both values on both replicas. Agreement alone is insufficient if both copies lost an edit. |
| Real-time collaboration | Measure visible update delays in both directions using a common clock. Report the median, range, network conditions and missing updates. The assignment gives no maximum delay, so limit timing claims to the tested conditions. |

Include adverse cases such as concurrent writes to the same field, deletion during an edit, repeated reconnects and restarting before synchronization. Define the expected outcome before each test. Report failures as well as successes.

### Assessment against all seven principles

Adapt Kleppmann et al.'s scorecard. For each principle, record **meets**, **partly meets**, **does not meet** or **unassessed** if evidence is insufficient. Support each rating with an observation or design decision and its limits.

| Principle | Evidence to examine |
| --- | --- |
| Responsiveness | Whether local work waits for a server and how quickly edits appear locally |
| Access across devices | Initial synchronization and updates between independent devices |
| Offline operation | Editing, local persistence and reopening without a connection |
| Collaboration | Concurrent edits, conflict handling and propagation delays |
| Long-term access | What remains usable if the provider stops operating |
| Security and privacy | Who can inspect stored and transmitted data, including the server operator |
| Ownership and control | Whether users can export, back up, restore and move their data independently |

### Discussion and conclusion

Relate the results to the architectural comparison in Chapter 3. Identify which operations can proceed during a network outage and which guarantees require coordination. The comparison is analytical; it does not establish a performance advantage over another implementation.

Return to Kleppmann et al.'s speculation. For each limitation, ask whether it comes from Goodstate, the Kanban application, the browser or the need to coordinate distributed state. A missing feature in one application cannot establish that the web platform prevents it.

Use the [Conclusion](thesis/chapters/conclusion.tex) to answer both parts of the research question: **how** the architecture works and **to what extent** the application fulfils the principles. State which design lessons could transfer to other collaborative web applications and under what conditions.

## Suggested order of work

| Priority | Change | Estimated length |
| --- | --- | --- |
| Essential | Run the evaluation and write up the results and discussion | 5–8 pages |
| Essential | Integrate design alternatives and trade-offs into Chapter 8 | 2–3 pages |
| Essential | Write the conclusion once the findings are available | 1–2 pages |
| Highly recommended | Add the web platform chapter after Chapter 6 | 3–4 pages |
| Recommended | State the design objectives and explain implementation lessons | 1–2 pages, partly overlapping the design alternatives |

Keep the existing order of the demonstration and implementation chapters. With both proposed chapters added, the practical sequence would be **8. A Local-First Kanban Board**, **9. Design and Implementation of Goodstate**, **10. Evaluation**, then **Conclusion**. Update the introduction's roadmap and the future-tense evaluation plan in §1.2 once the evaluation is complete.
