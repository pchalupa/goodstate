# Evaluating Goodstate under Systems Development Research: which methods fit step 5, and how to run them in a browser

Researched **2026-12-16**. The question is how to carry out step 5 of Systems Development Research (SDR), "observe and evaluate the system", for Goodstate and its Kanban example. It covers what SDR and the design science evaluation frameworks say, the published method behind each kind of evidence that the [methodology chapter][ch-method] plans, how to run each method in Chromium with Playwright, and which further methods are worth the cost for a single author. It builds on an earlier note, [_Evaluating Goodstate_][prior] (2026-12-13, uncommitted, in the `goodstate-evaluation` worktree), cited here as **the prior note**. That note covers property-based testing, simulation, benchmarking, Cognitive Dimensions, GQM and the SIGSOFT standards; this note does not repeat them. SDR itself is covered in [Systems Development Research](systems-development-research.md), cited here as **the SDR note**. Claims about the papers were checked in the copies listed below. Bibliographic data was checked against Crossref on 2026-12-16. §12 lists what I could not verify.

**Papers, reports and books** (page numbers are those printed on the copy read, unless the table says otherwise):

| Topic                            | Source                                                                                                                                                                                                                | Copy read                                                                                                                  |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| SDR                              | Nunamaker, Chen, Purdin, "Systems Development in Information Systems Research", _JMIS_ 7(3):89–106, 1990, doi:10.1080/07421222.1990.11517898                                                                          | [scan in `docs/papers`][nc-pdf], pp. 98–101 re-read                                                                        |
| DSR evaluation methods           | Hevner, March, Park, Ram, "Design Science in Information Systems Research", _MIS Quarterly_ 28(1):75–105, 2004, doi:10.2307/25148625                                                                                  | [publisher-typeset copy][hevner], pp. 85–86 re-read                                                                        |
| Demonstration vs evaluation      | Peffers, Tuunanen, Rothenberger, Chatterjee, "A Design Science Research Methodology for Information Systems Research", _JMIS_ 24(3):45–77, 2007, doi:10.2753/MIS0742-1222240302                                       | [co-author's copy of the published article][peffers], pp. 55–56                                                            |
| Evaluation strategies            | Venable, Pries-Heje, Baskerville, "FEDS: a Framework for Evaluation in Design Science Research", _EJIS_ 25(1):77–89, 2016, doi:10.1057/ejis.2014.36                                                                   | [open-access advance online version, Curtin repository via the Internet Archive][feds], pp. 1–13 (see §12 on page mapping) |
| Resource-efficient evaluation    | Baskerville, Pries-Heje, Venable, "MEDS: Methodology for Evaluation in Design Science", _EJIS_ 35(5):830–847, 2026, doi:10.1080/0960085X.2026.2627280                                                                 | **abstract only**, through [OpenAlex][meds-oa]; the publisher's open-access PDF refused automated access                   |
| Evaluation criteria              | Prat, Comyn-Wattiau, Akoka, "Artifact Evaluation in Information Systems Design-Science Research – a Holistic View", PACIS 2014, paper 23                                                                              | **abstract only**, through [OpenAlex][prat14-oa]; AIS eLibrary, HAL and CORE refused automated access                      |
| Evaluation taxonomy              | Prat, Comyn-Wattiau, Akoka, "A Taxonomy of Evaluation Methods for Information Systems Artifacts", _JMIS_ 32(3):229–267, 2015, doi:10.1080/07421222.2015.1099390                                                       | **abstract only**, through [OpenAlex][prat15-oa]; no open copy found                                                       |
| Evaluation patterns              | Sonnenberg & vom Brocke, "Evaluation Patterns for Design Science Research Artefacts", EDSS 2011, CCIS 286, pp. 71–83, 2012, doi:10.1007/978-3-642-33681-2_7                                                           | [author's version, University of Liechtenstein][svb-patterns] (author-version pages 1–13)                                  |
| Ex ante and ex post evaluation   | Sonnenberg & vom Brocke, "Evaluations in the Science of the Artificial – Reconsidering the Build-Evaluate Pattern in Design Science Research", DESRIST 2012, LNCS 7286, pp. 381–397, doi:10.1007/978-3-642-29863-9_28 | [author's version][svb-desrist]; used only to confirm it is the companion paper                                            |
| Architecture evaluation          | Kazman, Klein, Clements, _ATAM: Method for Architecture Evaluation_, CMU/SEI-2000-TR-004, 2000                                                                                                                        | [SEI PDF][atam]                                                                                                            |
| Quality attribute scenarios      | Bachmann, Bass, Klein, _Deriving Architectural Tactics: A Step Toward Methodical Architectural Design_, CMU/SEI-2003-TR-004, 2003                                                                                     | [SEI PDF][tactics], §2.1                                                                                                   |
| Scenario-based analysis          | Kazman, Bass, Abowd, Webb, "SAAM: a method for analyzing the properties of software architectures", ICSE 1994, pp. 81–90, doi:10.1109/ICSE.1994.296768                                                                | **not read**; cited through the ATAM report                                                                                |
| Local-first ideals and scorecard | Kleppmann, Wiggins, van Hardenberg, McGranaghan, "Local-first software: you own your data, in spite of the cloud", Onward! 2019, pp. 154–178, doi:10.1145/3359591.3359737                                             | [copy in `docs/papers`][lfs], pp. 161–162, 171, 174; Table 1 checked as an image                                           |
| Case-study validity              | Runeson & Höst, "Guidelines for conducting and reporting case study research in software engineering", _EMSE_ 14(2):131–164, 2009, doi:10.1007/s10664-008-9102-8                                                      | [Lund University author version][runeson], §§2.2, 5.2.3                                                                    |
| Experiment validity              | Wohlin, Runeson, Höst, Ohlsson, Regnell, Wesslén, _Experimentation in Software Engineering_, Springer, 2012, doi:10.1007/978-3-642-29044-2                                                                            | **not read**; Springer refused automated access                                                                            |
| Reporting measurements           | Hoefler & Belli, "Scientific Benchmarking of Parallel Computing Systems: Twelve Ways to Tell the Masses when Reporting Performance Results", SC '15, pp. 1–12, doi:10.1145/2807591.2807644                            | [author PDF][hoefler], pp. 5, 8                                                                                            |
| Clock offset estimation          | Mills, Martin, Burbank, Kasch, _Network Time Protocol Version 4_, RFC 5905, 2010, doi:10.17487/RFC5905                                                                                                                | [RFC text][rfc5905], §8                                                                                                    |
| Validation taxonomy              | Zelkowitz & Wallace, "Experimental models for validating technology", _IEEE Computer_ 31(5):23–31, 1998, doi:10.1109/2.675630                                                                                         | **not read**; cited through Sonnenberg & vom Brocke                                                                        |
| Tool feature analysis            | Kitchenham, Linkman, Law, "DESMET: a methodology for evaluating software engineering methods and tools", _Computing & Control Engineering Journal_ 8(3):120–126, 1997, doi:10.1049/cce:19970304                       | **abstract only**, through [OpenAlex][desmet-oa]                                                                           |

**Specifications, documentation and source code**, fetched 2026-12-16:

- W3C, _High Resolution Time_, Working Draft of 6 November 2026 ([TR][hrtime-tr]) and Editor's Draft of the same date ([ED][hrtime-ed]): §§1, 1.2, 2.1, 4, 7.2.
- Playwright documentation at tag `v1.65.1` (`bbd9483`), the version in [`examples/react/package.json`][example-package]: [`BrowserContext`][pw-bc], [browser contexts][pw-contexts], [service workers][pw-sw], [emulation][pw-emu], [clock][pw-clock], [`BrowserType`][pw-bt]. Playwright source at the same tag: [`crServiceWorker.ts`][pw-crsw] and [`crNetworkManager.ts`][pw-crnm].
- Chrome DevTools Protocol, [`browser_protocol.json` at `424934d`][cdp]: `Network.emulateNetworkConditions`, `emulateNetworkConditionsByRule`, `overrideNetworkState`, `Storage.*`, `ServiceWorker.*`.
- Chromium source at `main` (`dc0f815`, 2026-12-16): [`throttling_network_transaction.cc`][cr-txn], [`throttling_network_interceptor.cc`][cr-int], [`throttling_controller.cc`][cr-ctl].
- vite-plugin-pwa, ["Development"][vite-pwa-dev] guide.

**This repository** at `4a2dda03` (2026-12-16) plus the uncommitted working tree listed in `git status`: the [methodology chapter][ch-method], the [SDR review][sdr-review], the [comparison chapter][ch-comparison], the [Kanban chapter][ch-kanban], [`examples/react/e2e`][e2e], [`fixtures.ts`][e2e-fixtures], [`playwright.config.ts`][pw-config], [`vite.config.ts`][vite-config], [`store.ts`][example-store] and [`packages/backup`][backup]. Nothing was executed.

---

## Short answer

1. **What SDR asks for.** Test the built system against the requirements stated in step 2, which "should be defined so that they are measurable and thus can be validated at the evaluation stage" [p. 99][nc-pdf]. Interpret the results against the conceptual framework [p. 100][nc-pdf]. Show that the system "is testable against all the stated objectives and requirements" and "can provide better solutions … than existing systems", and generalize what was learned [p. 101][nc-pdf]. SDR names case studies, field studies and laboratory and field experiments [p. 98][nc-pdf], but it gives no procedure. The design science frameworks supply one.
2. **Which strategy fits.** FEDS's **Technical Risk & Efficacy** strategy fits. FEDS recommends it when "the major design risk is technically oriented", when it is "prohibitively expensive to evaluate with real users and real systems in the real setting", or when the evaluation must show "that the utility/benefit is due to the artefact, not something else" [Table 1, p. 6][feds]. All three hold for a single author with a library and one demo app. The library internals (merge, convergence) can follow the **Purely Technical** strategy, which FEDS allows as part of a hybrid [pp. 6–7][feds]. In Sonnenberg and vom Brocke's terms, the thesis can carry out Eval1 to Eval3 but not Eval4, the naturalistic evaluation in use [pp. 7–8][svb-patterns]. That limit belongs in the limitations section.
3. **The three planned kinds of evidence each have a published method.**
   - Analytical comparison: scenario-based architecture evaluation, as in ATAM. Write six-part quality attribute scenarios (source, stimulus, environment, artifact, response, response measure) [SEI TR-004 §2.1][tactics] and record ATAM's outputs: risks, sensitivity points and tradeoff points [ATAM pp. 3, 7][atam].
   - Functional tests: black-box testing in Hevner et al.'s sense [Table 2, p. 86][hevner], scripted in Playwright with the expected outcome written down before each run.
   - Ideals rating: Kleppmann et al.'s Table 1 [p. 162][lfs], with each mark tied to a test or design decision.
4. **Three facts change how the browser tests must be built.**
   - Playwright's `setOffline` also takes service workers offline in Chromium, unless `serviceWorkers: 'block'` is set [Playwright `crServiceWorker.ts`][pw-crsw].
   - Offline emulation seems not to affect a request that started before emulation was switched on, such as an open SSE stream. This is my reading of the Chromium source, and it is the reason the repository's fixture cuts sockets by hand (§5.2).
   - The service worker in the Vite dev server precaches a single entry [vite-plugin-pwa][vite-pwa-dev]. The "reopen offline" test must therefore run against a production build.
5. **Latency needs one clock.** The HR Time specification guarantees monotonic, comparable time only "for contexts that can reach each other by exchanging messages" [§2.1][hrtime-tr]. Two isolated Playwright contexts cannot. So convert both pages' timestamps to the Node test process's clock with an NTP-style offset estimate [RFC 5905 §8][rfc5905], or take both timestamps in Node. Use at least 30 trials per direction and network profile. Report the median with a rank-based 95% confidence interval, the minimum and maximum, and every raw value [Hoefler & Belli p. 5][hoefler].
6. **Add two further methods.** First, storage-durability and offline-load tests, which bear directly on Kleppmann et al.'s doubt about web apps (about two days). Second, property-based convergence tests, as in the prior note (two to three days). A feature matrix against Automerge, Yjs and others is worth doing only in DESMET's screening mode, filled from pinned documentation. Benchmarks and a Cognitive Dimensions walkthrough are optional.
7. **Threats.** Use Runeson and Höst's four aspects: construct, internal, external and reliability [§5.2.3][runeson]. The main mitigations for an author who also evaluates are to write down the expected outcomes and rating criteria before running anything, report failures and negative cases, publish the scripts and raw data, and ask one other person to re-rate the ideals table.

The plan with effort estimates is in §10.

---

## 1. Relation to the prior note, and corrections to it

The prior note predates the methodology chapter. It frames the evaluation as design science and ranks the methods by fit. This note frames it as SDR step 5. It replaces the prior note's framing (§7 there), its local-first rubric (§4) and its fault-injection notes (§5) where they disagree. The prior note remains the reference for property-based testing, simulation, benchmarking statistics and API usability.

Corrections and updates:

1. **Hevner et al.'s Table 2 puts simulation under _Experimental_, not _Testing_.** The table reads "3. Experimental: Controlled Experiment … Simulation – Execute artifact with artificial data" and "4. Testing: Functional (Black Box) Testing … Structural (White Box) Testing" [p. 86][hevner]. The prior note listed simulation under testing.
2. **FEDS has now been read in full** (the open-access advance online version). The four strategy names, the selection table and the four-step process are confirmed (§3.3). The prior note had only the abstract.
3. **Table 1's glyphs.** Kleppmann et al. mark "does not meet" with a red dot and "partially meets" with a yellow bar, not ✗ and — [p. 162][lfs]. This matters only when the table is reproduced.
4. **The repository has moved on.** There are now 64 `*.test.ts` files (the prior note counted 54) and seven Playwright specs in `examples/react/e2e`. One of them, [`local-data.spec.ts`][e2e-local-data], tests export and import of a local copy and a storage-persistence request (with `navigator.storage.persist` mocked). Export and import are uncommitted: [`packages/backup`][backup] and [ADR-42][adr42]. So the prior note's "no user-facing export" no longer holds for the working tree, and the ownership rating (ideal 7) has new evidence to examine. fast-check is still not a dependency.
5. **Peffers et al.'s pages.** Activity 4, Demonstration, is on p. 55, and Activity 5, Evaluation, on p. 56 [peffers].
6. **Playwright's offline mode.** The prior note did not address service workers or already-open connections. Both are covered in §5.2.

## 2. What SDR says about evaluation

The SDR note summarizes the paper (§§3–5 there). The points that bear on step 5, re-read in the scan:

- **Requirements are set up for evaluation in step 2.** "Requirements should be defined so that they are measurable and thus can be validated at the evaluation stage." In development research, researchers "usually do not formulate an explicit hypothesis, but they do make assumptions about the research domain and the technical environment". "Depending on the focus of the research, one might emphasize the new functionalities or innovative user interface features of the proposed new system rather than the throughput or the response time of the system." [p. 99][nc-pdf] This supports an evaluation built on functional scenarios, with timing kept secondary, which is how the methodology chapter treats the missing latency threshold.
- **Step 5.** "Once the system is built, researchers can test its performance and usability as stated in the requirement definition phase, as well as observe its impacts on individuals, groups, or organizations. The test results should be interpreted and evaluated based on the conceptual framework and the requirements of the system defined at the earlier stages." [p. 100][nc-pdf] The two named routes are experimentation (after Basili, Selby and Hutchens) and observation (surveys, case studies). A researcher who writes up a system they built is "actively participating", which the paper calls action research [pp. 100–101][nc-pdf].
- **Figure 3's research issues for step 5.** "Observe the use of the system by case studies and field studies"; "Evaluate the system by laboratory experiments or field experiments"; "Develop new theories/models based on the observation and experimentation of the system's usage"; "Consolidate experiences learned" [p. 98][nc-pdf].
- **Proof by demonstration.** "When the proposed solution of the research problem cannot be proven mathematically and tested empirically, or if it proposes a new way of doing things, researchers may elect to develop a system to demonstrate the validity of the solution … This approach is equivalent to a proof-by-demonstration." [p. 98][nc-pdf]
- **The five criteria** include "(3) the system is testable against all the stated objectives and requirements, (4) the new system can provide better solutions to IS problems than existing systems, and (5) experience and design expertise gained from building the system can be generalized for future use" [p. 101][nc-pdf].

What this leaves open: SDR names the kinds of study but not how to choose between them, what to measure, or how to keep an evaluation by the author honest. Criterion (4) asks for a comparison with existing systems, which the methodology chapter currently meets only through the analytical comparison with a server-centred design. The design science frameworks below fill these gaps.

## 3. What design science evaluation frameworks add

### 3.1 Hevner et al.: the five method types

Guideline 3: "The utility, quality, and efficacy of a design artifact must be rigorously demonstrated via well-executed evaluation methods." IT artifacts "can be evaluated in terms of functionality, completeness, consistency, accuracy, performance, reliability, usability, fit with the organization, and other relevant quality attributes" [p. 85][hevner]. Table 2, "Design Evaluation Methods" [p. 86][hevner]:

| Type          | Methods (verbatim labels)                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Observational | Case Study; Field Study                                                                                      |
| Analytical    | Static Analysis; Architecture Analysis; Optimization; Dynamic Analysis (e.g., performance)                   |
| Experimental  | Controlled Experiment; Simulation ("Execute artifact with artificial data")                                  |
| Testing       | Functional (Black Box) Testing; Structural (White Box) Testing                                               |
| Descriptive   | Informed Argument; Scenarios ("Construct detailed scenarios around the artifact to demonstrate its utility") |

"Descriptive methods of evaluation should only be used for especially innovative artifacts for which other forms of evaluation may not be feasible." [p. 86][hevner] For this thesis, this means the Alice and Bob observation in the Kanban chapter is a _descriptive scenario_ until it is rerun as a scripted test with a stated expected outcome. After that it counts as _functional testing_.

### 3.2 Peffers et al.: demonstration is not evaluation

Activity 4, Demonstration: "Demonstrate the use of the artifact to solve one or more instances of the problem. This could involve its use in experimentation, simulation, case study, proof, or other appropriate activity." [p. 55][peffers] Activity 5, Evaluation: "Observe and measure how well the artifact supports a solution to the problem. This activity involves comparing the objectives of a solution to actual observed results from use of the artifact in the demonstration." It "could include items such as a comparison of the artifact's functionality with the solution objectives", and "quantifiable measures of system performance, such as response time or availability". [p. 56][peffers] Peffers et al. note that Nunamaker et al. include both phases [p. 55][peffers].

For the thesis: the Kanban chapter is the demonstration. The evaluation chapter compares the three requirements and the seven ideals with what was observed. The prior note's warning stands. The SIGSOFT standard treats "toy examples (sometimes misrepresented as 'case studies')" as an antipattern [prior note §7][prior], so the Kanban board should not be called a case study.

### 3.3 FEDS: why, when, how and what to evaluate

FEDS describes each _evaluation episode_ along two dimensions [pp. 3–5][feds]:

- **Functional purpose: formative or summative.** Formative evaluations "provide a basis for successful action in improving the characteristics or performance of the evaluand". Summative evaluations support decisions about "the selection of the evaluand for an application" [p. 2][feds].
- **Paradigm: artificial or naturalistic.** "Artificial evaluation includes laboratory experiments, simulations, criteria-based analysis, theoretical arguments, and mathematical proofs." Naturalistic evaluation uses "real people, real systems, and real settings" and includes "case studies, field studies, field experiments, surveys, ethnography, phenomenology, hermeneutic methods, and action research". Artificial evaluation brings "better repeatability and falsifiability" but "may not correspond to real use" [p. 5][feds].

**Ex ante and ex post** describe timing, not purpose. Ex ante evaluation happens before a system is built, and ex post evaluation after it is built. "Ex ante and ex post refer only to timing. A summative evaluation may be required on an ex ante or intermediate basis … and ex post evaluations may also have formative purposes." [p. 3][feds]

**The four strategies** [pp. 5–6 and Table 1, p. 6][feds]:

| Strategy                   | Trajectory                                                                                                                 | Choose it when (Table 1, verbatim)                                                                                                                                                                                                                                                     |
| -------------------------- | -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Quick & Simple             | little formative evaluation, then quickly summative and naturalistic                                                       | "If small and simple construction of design, with low social and technical risk and uncertainty"                                                                                                                                                                                       |
| Human Risk & Effectiveness | early formative, quickly naturalistic, summative at the end                                                                | "If the major design risk is social or user oriented and/or If it is relatively cheap to evaluate with real users in their real context and/or If a critical goal … is to rigorously establish that the utility/benefit will continue in real situations and over the long run"        |
| Technical Risk & Efficacy  | "artificial formative evaluations iteratively early", then "summative artificial evaluations"; naturalistic "near the end" | "If the major design risk is technically oriented and/or If it is prohibitively expensive to evaluate with real users and real systems in the real setting and/or If a critical goal … is to rigorously establish that the utility/benefit is due to the artefact, not something else" |
| Purely Technical Artefact  | like Quick & Simple but artificial throughout                                                                              | "If artefact is purely technical (no social aspects) or artefact use will be well in future and not today"                                                                                                                                                                             |

The four-step process: "(1) explicate the goals of the evaluation, (2) choose the evaluation strategy or strategies, (3) determine the properties to evaluate, and (4) design the individual evaluation episode(s)" [p. 6][feds]. The goals in step 1 are rigour, uncertainty and risk reduction, ethics, and efficiency. "Efficient evaluation balances the above goals … against the resources available" [pp. 6–7][feds]. Step 4 asks for an explicit plan ("Who? Is doing what? When?") after identifying "what resources are in short supply" [p. 8][feds]. FEDS also allows hybrids: one example begins "with a purely technical strategy" and then shifts to another [p. 6][feds].

**Which strategy fits this thesis.** Technical Risk & Efficacy, with the library internals evaluated under Purely Technical. My reasons, checked against FEDS's heuristics [p. 7][feds]:

- _Design risk._ The open questions are technical: whether concurrent edits converge without loss, whether an edit survives a closed tab, whether the app loads offline. The research question asks "to what extent" a web app _can_ meet the ideals, not whether a team adopts it. The first heuristic sends technically oriented risk to Technical Risk & Efficacy.
- _Cost of real users._ A team using the board for weeks would be a naturalistic, Eval4-style study. For a single author within a bachelor's timeline it is "prohibitively expensive" in time. The second heuristic points the same way.
- _Attribution._ The methodology chapter's limitations already require attributing each finding to Goodstate, the application or the browser. That is FEDS's efficacy goal, "that the utility/benefit is due to the artefact, not something else", and artificial evaluation is the paradigm FEDS recommends for it [pp. 6–7][feds].
- _Why not the others._ Quick & Simple requires "low social and technical risk", which does not hold. Human Risk & Effectiveness targets social risk, which is not the question. Purely Technical alone would ignore that the ideals are about users' experience of the app (no spinners, ownership).

FEDS also says that "near the end of this strategy more naturalistic evaluations are engaged" [p. 6][feds]. The thesis can approximate this cheaply but should not overstate it. One option is a latency run against the deployed board at `example-react.goodstate.dev` (see [`wrangler.jsonc`][wrangler]) over a real network. That is a real system with scripted users, so it stays an artificial evaluation. State plainly that no naturalistic evaluation took place.

**MEDS (2026).** The same authors' follow-up proposes "a four-step evaluation method" with three components: "MuSCoW (Must, Should, Could, Won't), the DSR Evaluation Selection Framework, and Short-Scoping of evaluation methods". It aims to give novices "a programme of effective and resource-efficient DSR evaluations" [abstract][meds-oa]. I read only the abstract. Its MuSCoW idea matches §10's split into essential and optional episodes, but cite MEDS only for what its abstract says.

### 3.4 Prat et al.: what to evaluate

The 2014 paper organizes evaluation criteria in "a hierarchy of evaluation criteria for IS artifacts organized according to the dimensions of a system (goal, environment, structure, activity, and evolution)". It adds "a model providing a high-level abstraction of evaluation methods" and generic methods induced from 26 papers [abstract][prat14-oa]. The 2015 JMIS article turns this into a taxonomy. Applying it to ten years of DSR papers in the AIS basket journals, it finds "seven typical evaluation patterns: demonstration; simulation- and metric-based benchmarking of artifacts; practice-based evaluation of effectiveness; simulation- and metric-based absolute evaluation of artifacts; practice-based evaluation of usefulness or ease of use; laboratory, student-based evaluation of usefulness; and algorithmic complexity analysis". It also finds "a focus of artifact evaluation practice on a few criteria" [abstract][prat15-oa].

I could not read either full text, so the criteria under each dimension are not given here. As a checklist of where the thesis's evidence falls, the five dimensions still help. The mapping is mine, not Prat et al.'s:

| Dimension   | Goodstate and the Kanban app                                                         | Planned evidence                          |
| ----------- | ------------------------------------------------------------------------------------ | ----------------------------------------- |
| Goal        | The three requirements and the seven ideals                                          | functional tests, ideals rating           |
| Environment | Fit with the browser platform (storage, service worker, lifecycle) and with a server | storage and offline-load tests (§8)       |
| Structure   | Architecture: store, sync engines, connectors, merging server                        | analytical comparison (§4)                |
| Activity    | Runtime behaviour: convergence, latency, robustness to disconnection                 | functional tests, latency, property tests |
| Evolution   | Schema changes, long-term readability of stored and exported data                    | ideal 5 (longevity); ADR-35, ADR-42       |

The last row is where the thesis currently has the least evidence.

### 3.5 Sonnenberg and vom Brocke: evaluation patterns along the process

Their Fig. 3 places one evaluation activity after each research activity: Eval1 after problem identification, Eval2 after design, Eval3 after construction and Eval4 after use. "Ex ante evaluations are conducted before the construction of any artefacts, ex post evaluations occur after the construction of any artefact." [p. 6][svb-patterns] Each activity has its own methods [pp. 7–8][svb-patterns]:

- **Eval1, Justify**: literature review, assertion, expert interviews. In the thesis this is the Introduction and the theory chapters, built on Kleppmann et al.'s doubts about web apps.
- **Eval2**: assertion, mathematical proof, logical reasoning, "Demonstration – Ex ante", simulation, benchmarking. It is "artificial". In the thesis this is the analytical comparison and the ADRs.
- **Eval3**: "Demonstration with prototype", "Experiment with prototype", "Experiment with system", benchmarking. Criteria include "feasibility, ease of use, effectiveness, efficiency, fidelity with real world phenomenon, operationality, robustness, or suitability". In the thesis these are the browser tests, latency measurements and ideals rating.
- **Eval4**: "Only naturalistic evaluations will be applied here": case study, field experiment, survey. The thesis does not reach this step.

The **Assertion** pattern ("Make an informed argument … about why the artefact design is superior") is, in their words, "the weakest form of validating an artefact and should be avoided except for motivating the design of an artefact". They borrow it from Zelkowitz and Wallace [pp. 9–10][svb-patterns]. The **Prototyping** pattern's steps are: specify the design, implement it, "construct a test case or analytical example" or select a real task, use the prototype, and "assess whether the tasks could be solved as intended" [p. 11][svb-patterns]. That is what the functional tests in §5 do.

### 3.6 Where each planned piece of evidence sits

| Evidence (methodology chapter)   | Hevner Table 2                                                    | FEDS episode          | Sonnenberg & vom Brocke          |
| -------------------------------- | ----------------------------------------------------------------- | --------------------- | -------------------------------- |
| Architectural comparison         | Analytical: architecture analysis; Descriptive: scenarios         | artificial, summative | Eval2                            |
| Functional tests in two sessions | Testing: functional (black box)                                   | artificial, summative | Eval3, prototyping               |
| Latency over repeated trials     | Analytical: dynamic analysis; Experimental: controlled experiment | artificial, summative | Eval3, experiment with prototype |
| Seven-ideals rating              | Analytical (criteria-based); Descriptive: informed argument       | artificial, summative | Eval3                            |
| Kanban chapter's Alice/Bob table | Descriptive: scenario                                             | artificial, formative | Eval3, demonstration             |
| Existing unit and e2e tests      | Testing: functional and structural                                | artificial, formative | Eval2–Eval3                      |

FEDS counts "criteria-based analysis" as artificial evaluation [p. 5][feds]. That is the category the ideals rating belongs to.

## 4. Evidence 1: the analytical comparison as a scenario-based architecture evaluation

**The method.** "The ATAM is intended for analysis of an architecture with respect to its quality attributes." It descends from SAAM [Kazman et al. 1994], "the predecessor to the ATAM" [p. 2][atam]. Its nine steps are grouped as presentation (1–3), investigation and analysis (4–6), testing (7–8) and reporting (9) [pp. 7–8][atam]. Step 5 generates a quality attribute utility tree, whose factors "are elicited, specified down to the level of scenarios, annotated with stimuli and responses, and prioritized". Step 6 analyses the architectural approaches against those scenarios, and "during this step architectural risks, sensitivity points, and tradeoff points are identified" [p. 7][atam]. The outputs are defined as follows:

- "Risks are architecturally important decisions that have not been made … or decisions that have been made but whose consequences are not fully understood."
- "Sensitivity points are parameters in the architecture to which some measurable quality attribute response is highly correlated."
- "A tradeoff point is found in the architecture when a parameter of an architectural construct is host to more than one sensitivity point where the measurable quality attributes are affected differently by changing that parameter." [p. 3][atam]

For a scenario to be well formed, "it must be clear what the stimulus is, what the environmental conditions are, and what the measurable or observable manifestation of the response is" [p. 14][atam]. ATAM distinguishes use case, growth and exploratory scenarios [p. 13][atam]. The SEI's later six-part form gives each scenario a stimulus, a response, a source of the stimulus, an environment, a stimulated artifact and a response measure [SEI TR-004 §2.1, p. 5][tactics].

**How to adapt it.** A full ATAM is a stakeholder workshop that the authors ran "in three consecutive days" [p. 25][atam]. A single author cannot run it, so the thesis should borrow the analysis steps (4–6 and 8) and its vocabulary, not claim to have performed an ATAM. The [comparison chapter][ch-comparison] already follows "the same task update" through both designs. The change is to make each case an explicit scenario and to record the outputs in ATAM's terms. Examples for the board:

| #   | Source, stimulus                      | Environment                             | Artifact                       | Response and measure (local-first design)                                         | Server-centred design                                       |
| --- | ------------------------------------- | --------------------------------------- | ------------------------------ | --------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| S1  | Member moves a ticket                 | device offline                          | store, IndexedDB connector     | move visible without a network round trip; persisted before the tab closes        | write cannot complete; app must queue or reject             |
| S2  | Two members edit different fields     | one device partitioned, then reconnects | store merge, sync engine       | both values on both devices after reconnection, no user action, no reload         | second writer sees conflict or overwrites, depending on API |
| S3  | Two members edit the same field       | concurrent                              | LWW register, clock            | one value kept on both devices; the other is lost (tradeoff point)                | last request wins at the server                             |
| S4  | Member adds a ticket to a full column | offline, column limit shared            | application rule               | cannot be checked against others' edits; limit can be exceeded after merge (risk) | server rejects the write                                    |
| S5  | Provider shuts the server down        | permanently                             | server, service worker, backup | app keeps working if cached; sync stops; data exportable                          | app and data unavailable                                    |
| S6  | User or browser clears site data      | data not yet synced                     | browser storage                | local edits lost unless synced or exported                                        | nothing lost locally; server holds data                     |

From these, the thesis can name sensitivity and tradeoff points that it already discusses informally:

- **State exchange of whole root entries.** It is a sensitivity point for sync payload size and latency as the board grows (the SDR review's §3 example).
- **The LWW timestamp source.** It is a tradeoff point between availability and lost updates on the same field.
- **The server as a merging replica.** It is a tradeoff point: it gives convergence for newly connected clients but requires the server to read plaintext (ideal 6).

S4 is the comparison chapter's existing "last place in a column" case, stated as a scenario.

**Use Kleppmann et al.'s rows as a baseline.** Table 1 rates "Thin client (web apps)" as meeting multi-device and collaboration only, and not meeting the other five ideals. It rates Trello as partly meeting fast, offline and longevity, meeting multi-device and collaboration, and not meeting privacy or user control [p. 162][lfs]. Reproducing those two rows next to the Kanban board's row turns the analytical comparison into a comparison against a published rating. That partly addresses SDR criterion (4) without building a second implementation.

**Threat.** ATAM's scenarios come from stakeholders, and here the author writes them. Mitigation: derive the scenarios from the three requirements and the seven ideals, not from Goodstate's strengths, and include exploratory scenarios that the design is expected to fail (S3, S4, S6).

## 5. Evidence 2: functional tests in two browser sessions

### 5.1 Test-case design and recording

Write each test as a test case before running it. Hevner et al.'s black-box testing, "execute artifact interfaces to discover failures" [p. 86][hevner], needs an oracle, and Sonnenberg and vom Brocke's prototyping pattern ends with "assess whether the tasks could be solved as intended" [p. 11][svb-patterns]. A record per case:

- **ID and requirement or ideal** it bears on.
- **Preconditions:** initial board, build (dev or production), browser version, server (in-process or deployed), network profile.
- **Steps:** each edit and connection change, per session, in order.
- **Expected state per session**, written before the run.
- **Observed state per session**, the pass or fail verdict and the trace or screenshot reference.
- **Attribution** of any failure to Goodstate, the application, the browser or the test harness (methodology chapter, "Research limitations").

The methodology chapter's synchronization test notes that "agreement alone would also be possible if both sessions lost the same edit". The oracle must therefore assert the _expected values_ on both sessions, not only that the sessions agree. The existing reorder test does this: [`board-drag.spec.ts`][e2e-board-drag] asserts the concrete final order on both devices.

### 5.2 Playwright mechanics that affect validity

**Isolation.** Each `BrowserContext` is "equivalent to incognito-like profiles … completely isolated, even when running in a single browser", with its own local storage [Playwright isolation][pw-contexts]. Two contexts therefore share no IndexedDB and no BroadcastChannel, so only the remote connection can carry an edit from one to the other, which is the thing under test. The [fixtures][e2e-fixtures] already open each extra device with `browser.newContext`. Two pages in _one_ context would sync through the app's `BroadcastConnector` ([`store.ts`][example-store]). That path is worth testing separately as the multi-tab case.

**What `setOffline` affects.**

- The documentation: offline emulation "only affects requests that go through the browser's regular network stack, such as page navigations, `fetch()`, `XMLHttpRequest` and WebSockets. It does not affect WebRTC traffic" [`BrowserContext.setOffline`][pw-bc].
- In Chromium, Playwright implements it as `Network.emulateNetworkConditions` with `offline` set, `latency: 0` and throughputs `-1` ("values of 0 remove any active throttling") [`crNetworkManager.ts` `_setOfflineForSession`][pw-crnm].
- **Service workers.** Service workers get the same treatment. `CRServiceWorker` creates a network manager and calls `updateOffline()`, unless the context has `serviceWorkers: 'block'` or the environment sets `PLAYWRIGHT_DISABLE_SERVICE_WORKER_NETWORK` [`crServiceWorker.ts`][pw-crsw]. So offline emulation does cover requests that the service worker makes to the network, and a cache-first fetch handler can still serve the app shell. Playwright's service worker guide says service workers are "only supported on Chromium-based browsers" and that requests made by the service worker are reported through the `BrowserContext` [service workers][pw-sw].
- **`navigator.onLine`.** CDP says the newer `emulateNetworkConditionsByRule` "does not affect `navigator` state", unlike the deprecated `emulateNetworkConditions` [CDP][cdp]. That implies Playwright's offline mode also flips `navigator.onLine`. This is my inference from the CDP text and was not tested.

**Already-open connections (SSE).** Chromium decides at request start whether a request goes through a throttling interceptor. `ThrottlingNetworkTransaction::Start` looks up an interceptor, and later `Read` calls fail with `ERR_INTERNET_DISCONNECTED` only if one was found (`CheckFailed`) [`throttling_network_transaction.cc`][cr-txn]. Interceptors exist only once network conditions have been set [`throttling_controller.cc` `SetNetworkConditions`][cr-ctl]. My reading is that an `EventSource` opened before the first `setOffline(true)` keeps receiving events. This is consistent with the repository's fixture, whose `setOnline(page, false)` calls `setOffline(true)` and then ends the device's proxied sockets by hand ("Open sync connections of each device, cut when the device goes offline") [`fixtures.ts`][e2e-fixtures]. It is inferred from Chromium `main`, not from the Chromium build bundled with Playwright 1.65.1. Confirm it with a one-off check: open SSE, call `setOffline(true)` without cutting sockets, edit on the other device, and see whether the update arrives. Either way, keep cutting connections at the proxy. That is the condition a real network loss creates.

**Throttling.** Playwright has no latency or bandwidth option. CDP's `Network.emulateNetworkConditions` is "deprecated in favor of the emulateNetworkConditionsByRule and overrideNetworkState commands". Its `latency` is the "minimum latency from request sent to response headers received" [CDP][cdp]. That latency does not delay individual events on an open SSE response, as the prior note (§5) observed. Delay the stream at the repository's TCP proxy instead. Do not mix CDP throttling with `setOffline`: Playwright sends `latency: 0` when it toggles offline mode. Whether that resets conditions set from another CDP session was not verified, because Chromium keys conditions per DevTools client [`throttling_controller.cc`][cr-ctl].

**Offline reopen needs a production build.** The Playwright web server runs `vite --mode test` [`playwright.config.ts`][pw-config], and the PWA plugin runs with `devOptions: { enabled: true }` [`vite.config.ts`][vite-config]. In development, vite-plugin-pwa puts "only one single registration on the service worker precache manifest" (for `generateSW`, it "will only register it on `additionalManifestEntries`") [vite-plugin-pwa][vite-pwa-dev]. A dev-server run cannot show whether the deployed board reopens offline. Run that test against `vite build` plus `vite preview`, as the SDR review also asks.

**Closing and reopening.** "Close the tab and reopen" has three variants, and each tests something different:

- **Same context, new page.** `page.close()` then `context.newPage()` tests reload from IndexedDB, and from the service worker cache when offline.
- **Browser restart.** `browserType.launchPersistentContext(userDataDir)` "uses persistent storage located at `userDataDir`", and "closing this context will automatically close the browser" [`BrowserType`][pw-bt]. Launching it twice on the same directory tests a full browser restart.
- **`storageState({ indexedDB: true })`.** It copies a snapshot into a new context [`BrowserContext.storageState`][pw-bc]. It tests the restore code, not persistence across a closed tab, so do not use it for the offline requirement.

**Fake clocks.** Playwright's `page.clock` overrides `Date`, timers, `requestAnimationFrame` and `performance` [clock][pw-clock]. Do not install it in latency runs. It also changes the hybrid logical clock's input, which is useful only for deliberate clock-skew tests.

### 5.3 The test matrix

Each row lists the requirement it serves and what exists now. "Exists" means a spec with that intent is in the repository. It was not run for this note.

| Case                                                                                 | Requirement / ideal         | Exists                                                                  |
| ------------------------------------------------------------------------------------ | --------------------------- | ----------------------------------------------------------------------- |
| Offline device moves a ticket; board shows it and accepts further edits              | offline (3)                 | partly (`board-drag` reorder while offline)                             |
| Close tab after local save, reopen offline: app loads / edit restored (two verdicts) | offline (3)                 | no; online reload only (`dashboard`, `ticket`)                          |
| Alice/Bob: status offline on A, priority online on B, reconnect without reload       | sync after reconnection (4) | no; the Kanban chapter's table is a manual observation                  |
| Concurrent same-field edit                                                           | collaboration (4)           | no                                                                      |
| Delete on one device while the other edits the ticket                                | collaboration (4)           | no (`ticket` covers deletion across tabs only)                          |
| Repeated disconnect/reconnect during edits                                           | sync after reconnection     | no                                                                      |
| Restart before sync completes (persistent context)                                   | offline, sync               | no                                                                      |
| Pushes fail, then succeed                                                            | sync after reconnection     | yes (`devices`, "pushes changes a device made while its pushes failed") |
| New device receives full board                                                       | multi-device (2)            | yes (`devices`)                                                         |
| Two tabs in one context                                                              | collaboration, fast         | yes (`ticket`, "should delete the ticket in another tab")               |
| Export on one device, import on a non-syncing device                                 | user control (7)            | yes, uncommitted (`local-data`)                                         |

Report failures with the same weight as passes. The SDR review asks for adverse cases with expected outcomes defined in advance [SDR review, "Functional evaluation"][sdr-review].

## 6. Evidence 3: latency with a common clock

**Why one clock.** `Date.now()` follows the system clock, so its values "may either decrease or remain the same" when the clock is adjusted, and the specification leaves it unchanged for calendar use [HR Time §1][hrtime-tr]. `performance.now()` is monotonic and measured from the global's _time origin_, and `performance.timeOrigin` is "approximately the time after the Unix epoch that global's time origin happened" [§§4, 7.2][hrtime-tr]. Timestamps from different contexts can be put on one timeline "with the help of the timeOrigin attribute" [§1.2][hrtime-tr]. But "the monotonic properties only apply for contexts that can reach each other by exchanging messages", for example through `postMessage` or `BroadcastChannel` [§2.1][hrtime-tr]. Two isolated Playwright contexts cannot reach each other that way, so the specification does not guarantee that `timeOrigin + now()` in context A and in context B share a clock. Timestamps are also coarsened to 100 µs, or 5 µs when cross-origin isolated [§4][hrtime-ed]. That resolution is fine for millisecond latencies.

**Design** (my synthesis of the sources above):

1. **One Playwright worker drives both contexts** in one Chromium, each through its own proxy to one sync server. This is the existing fixture. Run the latency spec with `--workers=1` so that parallel tests do not compete for CPU.
2. **Mark the start in A.** A capture-phase listener for the input event that commits the edit (for example the select's change or the drop) records `performance.now()`. Starting the clock at Playwright's `click()` call would add Playwright's input dispatch time to every sample.
3. **Mark the end in B.** A `MutationObserver` on the ticket's element records `performance.now()` when the new value appears. A following `requestAnimationFrame` gives a second, "next frame" timestamp. Report the mutation time as the primary measure and the frame time as an upper bound on "visible".
4. **Put both on the Node clock.** Before and after each batch, estimate each page's offset to Node's `performance.now()` with an NTP-style exchange. Node records T1, the page returns its time (T2 = T3), Node records T4, and the offset is ½[(T2 − T1) + (T3 − T4)] with round-trip delay (T4 − T1) − (T3 − T2) [RFC 5905 §8][rfc5905]. Keep the exchange with the smallest delay; its offset error is bounded by half that delay. Report the offset drift between the start and end estimates. A simpler cross-check is `Date.now()` in both pages, which read the same OS clock on one machine. It has 1 ms resolution and can jump, so use it only as a check.
5. **Local echo baseline.** Measure, in the same harness, the time from the input event in A to the new value in A's own DOM. This is the "no spinners" number for ideal 1. Subtracting it from the cross-device latency shows how much of the delay is propagation.
6. **Network profiles.** No added delay, then one or two added one-way delays at the proxy (for example 50 ms and 200 ms). Apply the delay to both directions of the TCP stream, so that it also affects the open SSE stream, which CDP latency does not (§5.2). Optionally add a run against the deployed board.
7. **Trials.** Alternate directions (A→B, B→A) and randomize the order of profiles. My recommendation is at least 30 trials per direction per profile. Count updates that do not appear within a fixed timeout (for example 10 s) as _missing_. Do not drop them silently.

**Reporting.** Hoefler and Belli: do not assume normality without checking (Rule 6). Rank-based statistics such as the median and percentiles "do not assume a specific distribution". A nonparametric 95% confidence interval for the median runs from the measurement at rank ⌊(n − 1.96√n)/2⌋ to the one at rank ⌈1 + (n + 1.96√n)/2⌉, after Le Boudec [p. 5][hoefler]. For n = 30 that is ranks 9 and 22. Document "all varying factors and their levels as well as the complete experimental setup" (Rule 9) [p. 8][hoefler], and keep all raw samples (the prior note's SIGSOFT reference). Report per direction and profile: n, missing updates, median with 95% CI, minimum and maximum, and a dot or box plot of all values. With 30 samples, a 95th percentile rests on the top one or two values, so report p90 at most. The methodology chapter is right that without a stated threshold, timing conclusions are limited to the observed conditions.

## 7. Evidence 4: rating the application against the seven ideals

**How Kleppmann et al. rated.** Table 1, "Scoring various technologies with respect to the seven ideals of Section 2", uses three marks: ✓ "meets the ideal", a yellow bar "partially meets", and a red dot "does not meet" [p. 162][lfs]. Each row cites the section that argues its marks, for example "§ 3.2.1" for the thin client. Each column cites the section that defines its ideal (§§2.1–2.7). So every mark is backed by prose, not by measurement. The paper reports that "many technologies satisfy some of the goals, but none are able to satisfy them all" [p. 161][lfs]. Its own prototypes, including the Trello-like Trellis, were tested "by regularly using them within the development team (consisting of five members), reflecting critically on our experiences developing the software, and by conducting individual usability tests with approximately ten external users … We did not follow a formal evaluation methodology, but rather took an exploratory approach" [§4.2.4, p. 171][lfs]. For practitioners: "Start by scoring your app according to the ideals in Section 2." [§4.3.3, p. 174][lfs]

**Later work.** I found no peer-reviewed paper or Ink & Switch essay that scores one application against all seven ideals with stated evidence (searches on 2026-12-16; not exhaustive). Secondary sources report that Kleppmann's 2024 Local-First Conference keynote called the ideals a "gradient" rather than a checklist and proposed a new definition. The [slides][keynote-slides] are images without text, and I did not watch the video, so this is unverified (§12). The thesis should not rely on it.

**Procedure.**

1. **Write the criteria before testing.** For each ideal, state what "meets", "partly meets" and "does not meet" mean for this application, in terms of observable behaviour. For example, ideal 3 meets only if the board both _loads_ and _restores the edit_ offline after the tab is closed. The methodology chapter's offline test records these as separate verdicts.
2. **One evidence line per mark.** Cite the test case, measurement or design decision (ADR) and its limits. Where evidence is missing, mark the ideal "unassessed", as the methodology chapter already plans.
3. **Attribute each shortfall** to Goodstate, the application, the browser platform or the need for coordination. This is the methodology chapter's own limitation, and it answers Kleppmann et al.'s speculation about web apps [pp. 165–166][lfs] without overgeneralizing.
4. **Show the baseline rows** "Thin client (web apps)" and Trello from Table 1 next to the board (§4).
5. **Ask a second rater** to rate the table from the evidence lines alone, and report agreement and disagreements. This addresses the reliability threat (§9).

**Starting evidence per ideal** (from reading the repository, not from tests):

| Ideal (Table 1 label) | Evidence to cite                                                                                                        | Gap                                                                        |
| --------------------- | ----------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------- |
| 1. Fast               | local echo latency (§6); writes go to the local store first                                                             | measurement                                                                |
| 2. Multi-device       | `devices.spec.ts` new device gets full board                                                                            | depends on the sync server and sign-in; state this                         |
| 3. Offline            | offline edit tests; IndexedDB connector; PWA service worker                                                             | offline reopen on a production build                                       |
| 4. Collaboration      | reorder convergence; Alice/Bob; latency                                                                                 | Alice/Bob spec; same-field and delete cases                                |
| 5. Longevity          | data on device; self-describing JSON export (ADR-42, uncommitted)                                                       | app code depends on the server unless cached; schema evolution limits      |
| 6. Privacy            | the server is a merging replica and reads state (ADR-22); I found no encryption in `packages/*/src` or `examples/*/src` | likely "does not meet"; Table 1 gives the thin client a red dot            |
| 7. User control       | export/import and `persist()` request (uncommitted); local copy is complete                                             | eviction and clearing site data; server not self-hostable by users (check) |

## 8. Other methods, ranked by value to the research question and cost

"Value" is my judgement of how directly a method bears on the research question's two parts. Costs are my estimates for one person who already knows the code.

| Rank | Method                                                                              | What it answers                                                                                                | Already in the repository                            | Cost      |
| ---- | ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- | --------- |
| 1    | Storage-durability tests                                                            | Ideals 3, 5, 7; the introduction's "close the tab" question; Kleppmann et al.'s worry about clearing site data | reload tests; `persist()` UI with a mocked API       | 1–2 days  |
| 2    | Service-worker offline-load test on the production build                            | Ideal 3; the "load the application itself" condition in the introduction                                       | none                                                 | 0.5–1 day |
| 3    | Property-based convergence tests (fast-check)                                       | Ideal 4; RQ part 1 (do independently edited copies converge)                                                   | seeded random RGA tests; fast-check not a dependency | 2–3 days  |
| 4    | Feature matrix against existing libraries (DESMET feature analysis, screening mode) | SDR criterion (4); RQ part 1 (what Goodstate does differently)                                                 | none                                                 | 2–3 days  |
| 5    | Randomized multi-replica simulation with a faulty in-memory network                 | Ideal 4 under loss, duplication and reordering                                                                 | none                                                 | 3–5 days  |
| 6    | Bundle size and performance benchmarks                                              | Ideal 1 (cost of the library); design objectives                                                               | four `*.bench.ts` files run by CodSpeed              | 1–5 days  |
| 7    | Cognitive Dimensions walkthrough of the API                                         | The "ordinary TypeScript values" design objective, not the RQ                                                  | none                                                 | 2–3 days  |

Notes:

- **Storage durability.**
  - Close the page right after the local write resolves, then reopen in the same context.
  - Restart the browser with `launchPersistentContext` before a sync completes.
  - Simulate clearing site data with CDP `Storage.clearDataForOrigin` ("Clears storage for origin") and check what the server or an exported copy restores.
  - Optionally shrink the quota with the experimental `Storage.overrideQuotaForOrigin` [CDP][cdp].
  - Playwright's `grantPermissions` list does not include persistent storage [`BrowserContext`][pw-bc]. The existing mock of `navigator.storage.persist` [`local-data.spec.ts`][e2e-local-data] tests the UI, not the browser's decision. Say so.
  - The storage semantics (best-effort and persistent buckets, IndexedDB durability hints) are covered in [Persisting CRDT metadata](crdt-metadata-persistence.md) §4 and [Local-first architecture](local-first-architecture.md). Cite those, not this note.
- **Offline load.** After the first online visit, wait for the service worker to control the page. Then call `setOffline(true)`, reload, and check that the board renders from IndexedDB. CDP `ServiceWorker.stopAllWorkers` [CDP][cdp] can test a cold service worker start.
- **Property tests and simulation.** See the prior note, §§2.1–2.2. Not repeated here.
- **Feature matrix.** DESMET identified "nine methods of evaluation" with selection criteria and detailed guidelines for "formal experiments, quantitative case studies and feature analysis evaluations" [abstract][desmet-oa]. Kitchenham's Part 6 column treats "selecting the list of features" and scoring candidates "in terms of their provision of and support for features that are important to the users" (abstract only). Pick 3–4 libraries from Automerge, Yjs, ElectricSQL, Replicache/Zero, TinyBase, Triplit and Jazz. Take features from the requirements and ideals: offline writes, persistence adapter for IndexedDB, sync transport, server role (relay or merging), conflict model per field, schema and typing, export, end-to-end encryption, licence and self-hosting. Fill each cell from the library's documentation at a pinned version and link the page. This is the cheapest way to answer SDR criterion (4) honestly. Without running the libraries, a cell records a documented feature, not a verified behaviour. Label it that way.
- **Benchmarks and Cognitive Dimensions.** See the prior note, §§3 and 6. Both bear on the library's design objectives more than on the research question.

## 9. Threats to validity for an author who also evaluates

**Schemes.** Runeson and Höst use four aspects, "similar to what is usually used in controlled experiments in software engineering (Wohlin et al. 2000)" [§5.2.3][runeson]:

- **Construct validity:** whether "the operational measures that are studied really represent what the researcher have in mind".
- **Internal validity:** relevant "when causal relations are examined" and an unknown third factor may be at work.
- **External validity:** case studies aim at "analytical generalization where the results are extended to cases which have common characteristics".
- **Reliability:** "to what extent the data and the analysis are dependent on the specific researchers".

Wohlin et al.'s experiment scheme is usually given as conclusion, internal, construct and external validity. I did not read the book, so cite Runeson and Höst's four aspects, which the methodology chapter's case-like design fits better.

**Threats specific to this study and mitigations a bachelor's thesis can apply:**

| Aspect      | Threat                                                                                                                 | Mitigation                                                                                                                                                                                   |
| ----------- | ---------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Construct   | "Real-time" and "seamless" have no stated threshold; a passing e2e assertion may test the harness, not the requirement | State each requirement as a measurable scenario (SDR p. 99; §4); assert concrete values, not just agreement; measure mutation and frame time separately                                      |
| Construct   | Ideals rated from the author's reading of them                                                                         | Criteria per mark written before testing (§7); baseline rows from Kleppmann et al.                                                                                                           |
| Internal    | Shared clock, CPU contention, dev build, test proxy behaviour influence results                                        | Single worker; clock offset with stated error (§6); production build for load tests; record versions and hardware (Hoefler & Belli Rule 9)                                                   |
| Internal    | Attribution: a failure could come from Goodstate, app, browser or harness                                              | Attribution field in every test record (§5.1); one-off checks such as the SSE offline check (§5.2)                                                                                           |
| External    | One app, one browser engine (Chromium only in [`playwright.config.ts`][pw-config]), local network, small boards        | Claim analytical generalization only; state the Chromium limit; optionally one Firefox or WebKit run of the offline cases                                                                    |
| Reliability | Author chose scenarios and interprets results                                                                          | Exploratory scenarios expected to fail (§4); report failures and "negative cases" [Runeson & Höst §5.2.3][runeson]; publish specs, seeds and raw data at a cited commit; second rater for §7 |

Runeson and Höst's triangulation types [§2.2][runeson] map onto the plan. _Methodological triangulation_ means testing the same claim with an analytical scenario, a browser test and, where available, a property test. _Data triangulation_ means repeating runs on different occasions, for example the local server and the deployed board. _Observer triangulation_ means the second rater. Burstein and Gregor's objectivity criterion, summarized in the SDR note §6.2, asks the thesis to state the author's dual role. The methodology chapter already does.

## 10. Recommended evaluation plan

Ordered by priority. Effort is my estimate in working days. "RQ1" is the first part of the research question (how local-first architecture can be applied), "RQ2" the second (to what extent the ideals can be fulfilled).

| #   | Episode                                                             | Method and basis                                                                          | Answers                                                 | Effort | Priority    |
| --- | ------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------ | ----------- |
| 1   | Write the evaluation protocol                                       | FEDS steps 1–4 [p. 6][feds]; test-case template (§5.1); ideals criteria (§7)              | all; reliability threat                                 | 1      | essential   |
| 2   | Scenario-based architecture comparison                              | ATAM steps 4–6 and 8 with six-part scenarios (§4); Hevner "architecture analysis"         | RQ1; SDR criterion (4) against the thin-client baseline | 2–3    | essential   |
| 3   | Functional tests in two contexts, incl. Alice/Bob and adverse cases | black-box testing, Playwright (§5); production build for offline reopen                   | the three requirements; ideals 2, 3, 4; RQ2             | 3–4    | essential   |
| 4   | Latency with a common clock                                         | controlled experiment / dynamic analysis (§6); RFC 5905 offset; Hoefler & Belli reporting | real-time requirement; ideals 1, 4                      | 2–3    | essential   |
| 5   | Storage-durability and offline-load tests                           | testing (§8, ranks 1–2)                                                                   | ideals 3, 5, 7; the web-platform half of RQ2            | 1.5–3  | essential   |
| 6   | Seven-ideals rating with baseline rows and a second rater           | criteria-based analysis after Kleppmann et al. Table 1 (§7)                               | RQ2                                                     | 1–2    | essential   |
| 7   | Property-based convergence tests                                    | testing/simulation (prior note §2.1)                                                      | ideal 4; RQ1                                            | 2–3    | recommended |
| 8   | Feature matrix vs. 3–4 libraries                                    | DESMET feature analysis, screening mode (§8)                                              | SDR criterion (4); RQ1                                  | 2–3    | recommended |
| 9   | Threats-to-validity section and lessons learned                     | Runeson & Höst §5.2.3; SDR step 5 "Consolidate experiences learned"                       | SDR criterion (5)                                       | 1      | essential   |
| 10  | Simulation, benchmarks, CD walkthrough                              | prior note §§2.2, 3, 6                                                                    | design objectives                                       | 3–10   | optional    |

The essential episodes (1–6 and 9) total about 12–17 days. Adding 7 and 8 gives about 16–23. The order matters for FEDS's formative role. Run 3 and 5 early, because their failures may change the design (SDR's return paths), and leave the rating (6) for last.

Suggested chapter structure, consistent with the SDR review's "Evaluation" chapter:

1. Evaluation design: SDR step 5, FEDS strategy and why, and the episode table above.
2. Environment and protocol.
3. Architectural scenarios and their sensitivity and tradeoff points.
4. Functional results per requirement.
5. Latency.
6. Storage and offline load.
7. The ideals table.
8. Threats to validity.
9. Lessons learned.

## 11. BibTeX-ready entries

Format and key style follow [`bibliography.bib`][bib]. `systems-development-in-is-research` and `local-first-software` are already there. Keys for sources the prior note also proposes are kept the same, so the two notes do not conflict: `design-science`, `design-science-methodology`, `feds`, `case-study-guidelines` and `experimentation-se`. Metadata was checked against Crossref on 2026-12-16, except for the SEI reports, the W3C draft and the Playwright documentation, which have no Crossref record.

```bibtex
@article{design-science,
	author = {Hevner, Alan R. and March, Salvatore T. and Park, Jinsoo and Ram, Sudha},
	title = {Design Science in Information Systems Research},
	journal = {MIS Quarterly},
	volume = {28},
	number = {1},
	pages = {75--105},
	year = {2004},
	doi = {10.2307/25148625},
}
@article{design-science-methodology,
	author = {Peffers, Ken and Tuunanen, Tuure and Rothenberger, Marcus A. and Chatterjee, Samir},
	title = {A Design Science Research Methodology for Information Systems Research},
	journal = {Journal of Management Information Systems},
	volume = {24},
	number = {3},
	pages = {45--77},
	year = {2007},
	doi = {10.2753/MIS0742-1222240302},
}
@article{feds,
	author = {Venable, John and Pries-Heje, Jan and Baskerville, Richard},
	title = {{FEDS}: A Framework for Evaluation in Design Science Research},
	journal = {European Journal of Information Systems},
	volume = {25},
	number = {1},
	pages = {77--89},
	year = {2016},
	doi = {10.1057/ejis.2014.36},
}
@article{methodology-for-evaluation-in-design-science,
	author = {Baskerville, Richard and Pries-Heje, Jan and Venable, John R.},
	title = {{MEDS}: Methodology for Evaluation in Design Science},
	journal = {European Journal of Information Systems},
	volume = {35},
	number = {5},
	pages = {830--847},
	year = {2026},
	doi = {10.1080/0960085X.2026.2627280},
}
@article{taxonomy-of-evaluation-methods,
	author = {Prat, Nicolas and Comyn-Wattiau, Isabelle and Akoka, Jacky},
	title = {A Taxonomy of Evaluation Methods for Information Systems Artifacts},
	journal = {Journal of Management Information Systems},
	volume = {32},
	number = {3},
	pages = {229--267},
	year = {2015},
	doi = {10.1080/07421222.2015.1099390},
}
@inproceedings{evaluation-patterns,
	author = {Sonnenberg, Christian and vom Brocke, Jan},
	title = {Evaluation Patterns for Design Science Research Artefacts},
	booktitle = {Practical Aspects of Design Science},
	eventtitle = {European Design Science Symposium (EDSS 2011)},
	editor = {Helfert, Markus and Donnellan, Brian},
	series = {Communications in Computer and Information Science},
	volume = {286},
	publisher = {Springer},
	location = {Berlin, Heidelberg},
	year = {2012},
	pages = {71--83},
	doi = {10.1007/978-3-642-33681-2_7},
}
@inproceedings{reconsidering-build-evaluate,
	author = {Sonnenberg, Christian and vom Brocke, Jan},
	title = {Evaluations in the Science of the Artificial -- Reconsidering the Build-Evaluate Pattern in Design Science Research},
	booktitle = {Design Science Research in Information Systems. Advances in Theory and Practice},
	eventtitle = {DESRIST 2012},
	editor = {Peffers, Ken and Rothenberger, Marcus and Kuechler, Bill},
	series = {Lecture Notes in Computer Science},
	volume = {7286},
	publisher = {Springer},
	location = {Berlin, Heidelberg},
	year = {2012},
	pages = {381--397},
	doi = {10.1007/978-3-642-29863-9_28},
}
@report{architecture-tradeoff-analysis-method,
	author = {Kazman, Rick and Klein, Mark and Clements, Paul},
	title = {{ATAM}: Method for Architecture Evaluation},
	type = {techreport},
	institution = {Software Engineering Institute, Carnegie Mellon University},
	number = {CMU/SEI-2000-TR-004},
	year = {2000},
	url = {https://www.sei.cmu.edu/library/atam-method-for-architecture-evaluation},
	urldate = {2026-12-16},
}
@report{deriving-architectural-tactics,
	author = {Bachmann, Felix and Bass, Len and Klein, Mark},
	title = {Deriving Architectural Tactics: A Step Toward Methodical Architectural Design},
	type = {techreport},
	institution = {Software Engineering Institute, Carnegie Mellon University},
	number = {CMU/SEI-2003-TR-004},
	year = {2003},
	url = {https://www.sei.cmu.edu/library/deriving-architectural-tactics-a-step-toward-methodical-architectural-design/},
	urldate = {2026-12-16},
}
@inproceedings{saam,
	author = {Kazman, Rick and Bass, Len and Abowd, Gregory and Webb, Mike},
	title = {{SAAM}: A Method for Analyzing the Properties of Software Architectures},
	booktitle = {Proceedings of the 16th International Conference on Software Engineering},
	eventtitle = {ICSE '94},
	venue = {Sorrento, Italy},
	publisher = {IEEE},
	year = {1994},
	pages = {81--90},
	doi = {10.1109/ICSE.1994.296768},
}
@article{case-study-guidelines,
	author = {Runeson, Per and H{\"o}st, Martin},
	title = {Guidelines for Conducting and Reporting Case Study Research in Software Engineering},
	journal = {Empirical Software Engineering},
	volume = {14},
	number = {2},
	pages = {131--164},
	year = {2009},
	doi = {10.1007/s10664-008-9102-8},
}
@book{experimentation-se,
	author = {Wohlin, Claes and Runeson, Per and H{\"o}st, Martin and Ohlsson, Magnus C. and Regnell, Bj{\"o}rn and Wessl{\'e}n, Anders},
	title = {Experimentation in Software Engineering},
	publisher = {Springer},
	location = {Berlin, Heidelberg},
	year = {2012},
	doi = {10.1007/978-3-642-29044-2},
}
@inproceedings{scientific-benchmarking,
	author = {Hoefler, Torsten and Belli, Roberto},
	title = {Scientific Benchmarking of Parallel Computing Systems: Twelve Ways to Tell the Masses when Reporting Performance Results},
	booktitle = {Proceedings of the International Conference for High Performance Computing, Networking, Storage and Analysis},
	eventtitle = {SC '15},
	venue = {Austin, TX, USA},
	publisher = {Association for Computing Machinery},
	location = {New York},
	year = {2015},
	pages = {1--12},
	doi = {10.1145/2807591.2807644},
}
@report{network-time-protocol,
	author = {Mills, David and Martin, Jim and Burbank, Jack and Kasch, William},
	title = {Network Time Protocol Version 4: Protocol and Algorithms Specification},
	type = {RFC},
	number = {5905},
	institution = {Internet Engineering Task Force},
	year = {2010},
	doi = {10.17487/RFC5905},
}
@online{high-resolution-time,
	author = {{W3C}},
	title = {High Resolution Time},
	date = {2026-11-06},
	url = {https://www.w3.org/TR/hr-time-3/},
	urldate = {2026-12-16},
}
@online{playwright,
	author = {{Microsoft}},
	title = {Playwright Documentation},
	version = {1.65.1},
	url = {https://playwright.dev/docs/intro},
	urldate = {2026-12-16},
}
@article{desmet,
	author = {Kitchenham, Barbara and Linkman, Stephen and Law, David},
	title = {{DESMET}: A Methodology for Evaluating Software Engineering Methods and Tools},
	journal = {Computing \& Control Engineering Journal},
	volume = {8},
	number = {3},
	pages = {120--126},
	year = {1997},
	doi = {10.1049/cce:19970304},
}
```

Notes on the entries:

- **`design-science`.** Crossref gives pages 75–106. The printed article and the prior note give 75–105. Check the last page of the issue copy.
- **`network-time-protocol`.** Crossref lists only Mills, Burbank and Kasch. The RFC's header also lists Jim Martin, so the entry follows the RFC.
- **`scientific-benchmarking`.** Pages are Crossref's 1–12. The ACM article number was not checked.
- **`methodology-for-evaluation-in-design-science`, `taxonomy-of-evaluation-methods`, `desmet`.** These were read only as abstracts. Cite them for what their abstracts say.

## 12. What I could not verify

- **Prat et al. 2014 and 2015.** Only the abstracts. The criteria under each of the five dimensions, and the 2015 taxonomy's six dimensions, are not reported here.
- **MEDS (2026).** Abstract only. Its steps and the DSR Evaluation Selection Framework were not read.
- **FEDS page numbers.** I read the advance online version, paginated 1–13. Issue pages 77–89 should correspond with an offset of 76, but I did not check the issue copy. Quote advance-online pages or check.
- **Sonnenberg and vom Brocke page numbers** are those of the author's version (1–13). The published pages 71–83 were not checked.
- **Wohlin et al.** Not read. The four experiment validity types are cited from general knowledge, and only Runeson and Höst's statement of similarity was read.
- **SAAM (1994), Zelkowitz & Wallace (1998), and Bass, Clements & Kazman's _Software Architecture in Practice_.** Not read. The six-part scenario comes from an SEI report that cites the book.
- **DESMET and Kitchenham's Part 6.** Abstracts only. The ACM copy of Part 6 is marked open access but refused automated access.
- **Later application-level ratings against the seven ideals.** None found. The searches were not exhaustive.
- **Kleppmann's 2024 keynote.** The slides contain no extractable text and the video was not watched. The "gradient" remark and the new definition come from secondary sources only.
- **Chromium behaviour of already-open connections under offline emulation.** Inferred from Chromium `main` source, not tested, and not checked against the Chromium build bundled with Playwright 1.65.1. Whether Playwright's `setOffline` resets throttling set from another CDP session is also unverified.
- **Cross-process comparability of `timeOrigin + now()` in Chromium.** The specification does not guarantee it. I did not check how Chromium computes `timeOrigin` per renderer process, so §6 recommends a Node-side clock either way.
- **`navigator.onLine` under Playwright's offline mode.** Inferred from CDP descriptions only.
- **The repository.** Observations come from reading files at `4a2dda03` and the uncommitted working tree. No test, build or benchmark was run. The encryption search was a text search for `crypto.subtle` and `encrypt`.
- **Effort estimates, the trial counts in §6, and the value ranking in §8** are my own judgement.

[prior]: ../../../../goodstate-evaluation/docs/notes/research/evaluation-methods.md
[nc-pdf]: ../../papers/systems-development-in-information-systems-research-nunamaker-et-al-1990.pdf
[lfs]: ../../papers/local-first-software-you-own-your-data-in-spite-of-the-cloud.pdf
[hevner]: https://www.in.th-nuernberg.de/professors/Holl/Personal/Hevner_DesignScience_ISRes.pdf
[peffers]: https://scholar.cgu.edu/samir-chatterjee/wp-content/uploads/sites/6/2013/07/jmis-article.pdf
[feds]: https://web.archive.org/web/20240727102803/https://espace.curtin.edu.au/bitstream/handle/20.500.11937/41727/203558_203558.pdf
[meds-oa]: https://api.openalex.org/works/doi:10.1080/0960085x.2026.2627280
[prat14-oa]: https://api.openalex.org/works/W394224699
[prat15-oa]: https://api.openalex.org/works/doi:10.1080/07421222.2015.1099390
[svb-patterns]: https://webdocs.uni.li/public/04570967.PDF
[svb-desrist]: https://webdocs.uni.li/public/04571167.PDF
[atam]: https://www.sei.cmu.edu/documents/629/2000_005_001_13706.pdf
[tactics]: https://www.sei.cmu.edu/documents/704/2003_005_001_14213.pdf
[runeson]: https://lup.lub.lu.se/search/files/2838283/1276782.pdf
[hoefler]: https://htor.inf.ethz.ch/publications/img/hoefler-scientific-benchmarking.pdf
[rfc5905]: https://www.rfc-editor.org/rfc/rfc5905#section-8
[desmet-oa]: https://api.openalex.org/works/doi:10.1049/cce:19970304
[keynote-slides]: https://speakerdeck.com/ept/the-past-present-and-future-of-local-first
[hrtime-tr]: https://www.w3.org/TR/hr-time-3/
[hrtime-ed]: https://w3c.github.io/hr-time/
[pw-bc]: https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/class-browsercontext.md
[pw-bt]: https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/api/class-browsertype.md
[pw-contexts]: https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/browser-contexts.md
[pw-sw]: https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/service-workers-js-python.md
[pw-emu]: https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/emulation.md
[pw-clock]: https://github.com/microsoft/playwright/blob/v1.65.1/docs/src/clock.md
[pw-crsw]: https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright-core/src/server/chromium/crServiceWorker.ts
[pw-crnm]: https://github.com/microsoft/playwright/blob/v1.65.1/packages/playwright-core/src/server/chromium/crNetworkManager.ts
[cdp]: https://github.com/ChromeDevTools/devtools-protocol/blob/424934d9397830d09b48e9d71258d2d1c7d86dba/json/browser_protocol.json
[cr-txn]: https://github.com/chromium/chromium/blob/dc0f815d26e597617e071bd80b302959c4f31d92/services/network/throttling/throttling_network_transaction.cc
[cr-int]: https://github.com/chromium/chromium/blob/dc0f815d26e597617e071bd80b302959c4f31d92/services/network/throttling/throttling_network_interceptor.cc
[cr-ctl]: https://github.com/chromium/chromium/blob/dc0f815d26e597617e071bd80b302959c4f31d92/services/network/throttling/throttling_controller.cc
[vite-pwa-dev]: https://vite-pwa-org.netlify.app/guide/development
[ch-method]: ../../thesis/chapters/research-methodology.tex
[ch-comparison]: ../../thesis/chapters/comparison-with-three-layered-architecture.tex
[ch-kanban]: ../../thesis/chapters/a-local-first-kanban-board.tex
[sdr-review]: ../../thesis-sdr-review.md
[bib]: ../../thesis/bibliography.bib
[adr42]: ../../decisions/ADR-42-export-backups-as-self-describing-json.md
[e2e]: ../../../examples/react/e2e
[e2e-fixtures]: ../../../examples/react/e2e/fixtures.ts
[e2e-board-drag]: ../../../examples/react/e2e/board-drag.spec.ts
[e2e-local-data]: ../../../examples/react/e2e/local-data.spec.ts
[pw-config]: ../../../examples/react/playwright.config.ts
[vite-config]: ../../../examples/react/vite.config.ts
[example-store]: ../../../examples/react/src/store.ts
[example-package]: ../../../examples/react/package.json
[wrangler]: ../../../examples/react/wrangler.jsonc
[backup]: ../../../packages/backup
