# Systems Development Research: what Nunamaker, Chen and Purdin proposed, how design science research absorbed it, and how it would frame this thesis

Researched **2026-12-13**. Nunamaker, Chen and Purdin's JMIS article was read in full, from the [copy in `docs/papers`][nc-pdf] (pp. 89–106, a scan of the printed issue). Claims about it cite its printed page numbers. The first draft of this note was written before that copy was available, from quotations in citing papers. Checking those quotations against the paper corrected several of them; §1.3 lists the differences. The HICSS companion paper and _The Last Research Mile_ were reachable only as abstracts and are marked so. Everything else in the table was read in full.

**Papers** (page numbers are the published ones where the copy carries them, otherwise the copy's own):

| Topic                                    | Source                                                                                                                                                                                                                                           | Copy read                                                                                                                                      |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| SDR, originating paper                   | Nunamaker, Chen, Purdin, "Systems Development in Information Systems Research", _Journal of Management Information Systems_ 7(3):89–106, 1990 (cited as 1990, 1991 and 1990–91), doi:10.1080/07421222.1990.11517898                              | [Full text, scan of the printed issue][nc-pdf] (printed pages 89–106). Abstract also checked on the [JMIS site][nc-jmis]                       |
| SDR, conference version                  | Nunamaker & Chen, "Systems development in information systems research", Proc. 23rd HICSS, vol. III, pp. 631–640, 1990, doi:10.1109/HICSS.1990.205401                                                                                            | **Abstract only**, the IEEE abstract as carried by [OpenAlex][nc-hicss-oa]                                                                     |
| SD research as action research, criteria | Burstein & Gregor, "The Systems Development or Engineering Approach to Research in Information Systems: An Action Research Perspective", Proc. 10th ACIS, Wellington, 1999, pp. 122–134, doi:10.4225/03/57DA300758D88 (Monash repository record) | [Monash repository PDF][bg99] (6 sheets, proceedings pages 122–134 printed)                                                                    |
| Nunamaker's later view                   | Nunamaker, Briggs, Derrick, Schwabe, "The Last Research Mile: Achieving Both Rigor and Relevance in Information Systems Research", _JMIS_ 32(3):10–47, 2015, doi:10.1080/07421222.2015.1094961                                                   | **Abstract only**, on the [JMIS site][lrm15]. The [UZH repository copy][lrm-zora] is restricted to registered users                            |
| Nunamaker's later view                   | Briggs, Nunamaker, Giboney, "Guest Editors' Introduction: On the Contributions of Applied Science/Engineering Research to Information Systems", _JMIS_ 32(3):3–9, 2015, doi:10.1080/07421222.2015.1094955                                        | [Full text on the JMIS site][ed15] (HTML, no page breaks)                                                                                      |
| DSR guidelines                           | Hevner, March, Park, Ram, "Design Science in Information Systems Research", _MIS Quarterly_ 28(1):75–105, 2004, doi:10.2307/25148625                                                                                                             | [Publisher-typeset copy on a TH Nürnberg staff page][hevner04]. The [accepted manuscript][hevner04-am] was used to check wording               |
| DSRM                                     | Peffers, Tuunanen, Rothenberger, Chatterjee, "A Design Science Research Methodology for Information Systems Research", _JMIS_ 24(3):45–77, 2007, doi:10.2753/MIS0742-1222240302                                                                  | [Author preprint on a VUB page][peffers07] (preprint pages 1–44, not the JMIS pages)                                                           |
| DSRM, earlier version                    | Peffers, Tuunanen, Gengler, Rossi, Hui, Virtanen, Bragge, "The Design Science Research Process: A Model for Producing and Presenting Information Systems Research", DESRIST 2006, Claremont, pp. 83–106 (arXiv's journal-ref says "83-16")       | [arXiv:2006.02763][peffers06] (posted 2020; PDF page numbers)                                                                                  |
| Comparison of DSR methodologies          | Venable, Pries-Heje, Baskerville, "Choosing a Design Science Research Methodology", Proc. ACIS 2017, Hobart                                                                                                                                      | [Roskilde University repository, version of record][venable17] (paper pages, one cover page added)                                             |
| Design science and action research       | Järvinen, _Action research as an approach in design science_, University of Tampere, Dept. of Computer Sciences, report D-2005-2, 2005                                                                                                           | [Tampere repository][jarvinen05] (PDF page numbers; the report prints none)                                                                    |
| Build/evaluate, four artifact types      | March & Smith, "Design and natural science research on information technology", _Decision Support Systems_ 15(4):251–266, 1995, doi:10.1016/0167-9236(94)00041-2                                                                                 | **Not read.** ScienceDirect and the SciSpace mirror returned 403. Used only through Hevner et al. and its [Crossref reference list][ms95-refs] |

**This repository** at `6eb8b9f4` (2026-12-13): [assignment][assignment], [`main.tex`][thesis-main], the thesis chapters, [`docs/decisions`][decisions], the test and benchmark files. Nothing was executed.

Companions in this directory: [Local-first software](local-first-software.md) (the seven ideals and the essay's scorecard, §3) and [Three-layered architecture](three-layered-architecture.md).

---

## Short answer

**What SDR is.** Nunamaker, Chen and Purdin argued that building a system can be a research method in information systems (IS), not just a way of producing research tools: "the use of systems development as a methodology in information systems (IS) research is described and defended". [p. 89][nc-pdf] It "fits comfortably into the category of applied science and belongs to the engineering, developmental, and formulative types of research". A built system counts as evidence: "a perfectly acceptable piece of evidence (artifact) in support of a 'proof,' where proof is taken to be any convincing argument in support of a worthwhile hypothesis. System development could be thought of as a 'proof-by-demonstration.'" [p. 91][nc-pdf] But the paper is equally firm that building alone is not enough: "Building a system in and of itself does not constitute research." [p. 103][nc-pdf]

**The process.** Figure 3, "A Process for Systems Development Research", has five steps, each with its own research issues: (1) construct a conceptual framework, (2) develop a system architecture, (3) analyze and design the system, (4) build the (prototype) system, (5) observe and evaluate the system. The steps run top to bottom, and a return path on the left links each later step back to earlier ones. [p. 98][nc-pdf] The text names step 5 more broadly: "Experiment, observe, and evaluate the system". [p. 100][nc-pdf]

**The framework.** Systems development sits at the centre of four research strategies, with theory building, experimentation and observation around it (Figure 2, [p. 94][nc-pdf]): "Systems development is the hub of research that interacts with other research methodologies to form an integrated and dynamic research program. In IS research, no one research methodology should be regarded as the preeminent research paradigm, because no one research methodology is sufficient by itself." [p. 95][nc-pdf]

**When building counts as research.** Five criteria [p. 101][nc-pdf]: the purpose is to study an important phenomenon through system building; the results make a significant contribution to the domain; the system is testable against all stated objectives and requirements; it provides better solutions than existing systems; and the experience and design expertise gained can be generalized. Burstein and Gregor turn these into five evaluation criteria with checklist questions: significance, internal validity, external validity, objectivity/confirmability, reliability/dependability/auditability. [pp. 127–129][bg99]

**Relation to DSR.** Hevner et al. (2004) and Peffers et al. (2007) both cite Nunamaker et al. as a founding paper of IS design science. Hevner et al. cite it for the definition of IT artifacts and attribute to it the phrase "proof by construction" [pp. 77, 84][hevner04], which the paper does not use; its words are "proof-by-demonstration" and "proof-of-concept" (§1.3). Peffers et al. list its five steps as one of seven inputs to their consensus process [Table 1, p. 31][peffers07]. Whether March & Smith (1995) cite it is unresolved (§7.1). Where they differ: DSR widens the artifact from "the system" to constructs, models, methods and instantiations; it requires a contribution beyond routine design; it sets out evaluation methods; and later variants add explicit communication and design theory. SDR's criteria and DSR's guidelines agree on testing against objectives, beating existing solutions, and generalizing what was learned.

**Criticisms.** None of the sources read is a paper-length critique of SDR. The criticisms are scattered through the literature. SDR says little about the researcher's role and takes no explicit philosophical stance [Burstein & Gregor p. 126][bg99], though the paper does call a participating researcher's case study "action research" [p. 101][nc-pdf]. It is an abstract model that leaves the actual research process to inference [Peffers et al. 2007 p. 9][peffers07]. It is "focused on system building activities, rather than research processes" [Peffers et al. 2006 p. 19][peffers06]. It is positivist, takes its problems from the literature, evaluates mainly by experiment, and its only output is the artifact, with no design theory [Venable et al. pp. 7–9][venable17]. Nunamaker's own 2015 paper warns against stopping at "a quick prototype, test it in a lab" [abstract][lrm15].

**This thesis** (the note's own analysis, §9). The theory chapters and the Goodstate and Kanban chapters already cover SDR steps 1–4. Step 5 is reduced to one observed scenario. There is no stated research question, no evaluation section and no account of the method. An evaluation section would need to test the library against the assignment's three requirements and the seven local-first principles, compare it with the three-layered baseline or existing libraries, name its evaluation methods (Hevner et al.'s Table 2 offers testing, analytical, experimental and descriptive ones), and state the author's role as both builder and evaluator.

---

## 1. The originating texts and what can be checked

### 1.1 Bibliographic details

The journal article is JMIS volume 7, number 3, pages 89–106. The printed footer reads "Journal of Management Information Systems / Winter 1990–91, Vol. 7, No. 3, pp. 89–106. Copyright © M. E. Sharpe, Inc., 1991." [p. 89][nc-pdf] The JMIS site lists it under "Volume 7 Number 3 1990", and Crossref gives a print date of December 1990. [JMIS][nc-jmis] [Crossref][nc-crossref] Citing papers use 1990 (Venable et al.), 1991 (Hevner et al., Peffers et al., Järvinen) or "1990-91" (Burstein & Gregor); all three follow from the "Winter 1990–91" issue date. The authors are Jay F. Nunamaker Jr., Minder Chen and Titus D. M. Purdin. One Malmö bachelor thesis cites a JSTOR stable URL for it, `jstor.org/stable/40397957`. [DiVA thesis, reference 30][diva-mau]

The paper says of itself: "An earlier version of this paper was originally published in the Proceedings of the Twenty-Third Hawaii International Conference on System Sciences (IEEE Computer Society Press, 1990)." [p. 89][nc-pdf] That conference paper has only two authors, Nunamaker and Chen, and appeared in volume III, pages 631–640. [Crossref][nc-hicss-crossref] Burstein and Gregor give its pages as "631-639". [p. 133][bg99]

The paper has seven sections: taxonomy of research (§1), a multimethodological approach (§2), systems development as a research methodology, argued from four historical examples (§3), the research process itself (§4), software engineering as the method (§5), systems development at the University of Arizona (§6) and a conclusion (§7).

### 1.2 The two abstracts

The JMIS abstract, as printed [p. 89][nc-pdf]:

> "In this paper, the use of systems development as a methodology in information systems (IS) research is described and defended. A framework to explain the nature of systems development as a research methodology in IS research is proposed. Use of this methodology in the engineering field in general is compared with its use specifically in computer science and computer engineering. An integrated program for conducting IS research that incorporates theory building, systems development, experimentation, and observation is proposed. Progress in several application domains is reviewed to provide a basis upon which to argue that systems development is a valid research methodology. A systems development research process is presented from a methodological perspective. Software engineering, which is the basic method of applying the systems development research methodology, is then discussed. It is the authors' belief that systems development and other research methodologies are complementary and that an integrated multi-dimensional and multimethodological approach will generate fruitful IS research results. The premise is that research contributions can result from systems development, experimentation, observation, and performance testing of the systems under development and that all of these research approaches are needed to investigate different aspects of the research question."

The HICSS abstract, as carried by OpenAlex [OpenAlex][nc-hicss-oa], adds the "dual nature":

> "The authors critically review systems development in information systems (IS) research. Several classification schemes of research are described and systems development is identified as a developmental, engineering, and formulative type of research. A framework of research is proposed to explain the dual nature of systems development as a research methodology and a research domain in IS research. […] A framework to classify IS research domain and various research methodologies in studying systems development is presented. It is suggested that systems development and empirical research methodologies are complementary to each other."

The paper calls its subject "a systems development research methodology" (the heading of §4) and Figure 3's left column "System Development Research Process". [pp. 97–98][nc-pdf] "SDRM" is Venable et al.'s abbreviation ("which we will abbreviate as 'SDRM' here"). [Venable et al. p. 2][venable17] This note uses "SDR" as the brief asked.

### 1.3 Where the citing papers differ from the original

The first draft of this note relied on these papers. Read against the original:

- **"Proof by construction."** Hevner et al. attribute "proof by construction" to the paper. [p. 84][hevner04] The paper does not use that phrase. It says "proof-by-demonstration" (pp. 91, 98) and "proof-of-concept" (pp. 92, 95, 96). [paper][nc-pdf] "Proof by construction" is Hevner et al.'s paraphrase.
- **The five criteria.** Burstein and Gregor print "should confirm to five criteria" and "an important phenomena". [pp. 127–128][bg99] The original reads "should conform to five criteria" and "an important phenomenon". [p. 101][nc-pdf]
- **The proof sentence.** Burstein and Gregor print "evidence (an artifact)". [p. 123][bg99] The original is "evidence (artifact)". [p. 91][nc-pdf]
- **The hub sentence.** Burstein and Gregor print "interacts with the other research methodologies". [p. 126][bg99] The original is "interacts with other research methodologies", on p. 95. [paper][nc-pdf]
- **Figure 3.** Venable et al.'s Table 1 drops the fourth research issue of step 1, "Study relevant disciplines for new approaches and ideas", and prints "laboratory experiments of field experiments" where the original has "or". [Venable et al. pp. 2–3][venable17] [p. 98][nc-pdf]
- **Step names.** Peffers et al.'s wording ("Build the system", "Experiment, observe, and evaluate the system") is the paper's running text; Venable et al.'s ("Build the (Prototype) System", "Observe & Evaluate the System") is the figure's. Both are the paper's own. [pp. 98–100][nc-pdf]
- **Blake's definition.** Burstein and Gregor quote "useful materials, devices, systems, or methods, including design and development of prototypes and processes" as Blake cited by Nunamaker and Chen at HICSS p. 631. [p. 124][bg99] The JMIS paper has the same definition of _development_, cited to Blake [6], on p. 90. [paper][nc-pdf]
- **Järvinen's passage.** The quotation in Järvinen ("concept - development - impact", the bridge between "concept" and "impact") is from pp. 92–94 and is accurate apart from "automates" for "automated". [Järvinen, PDF p. 8][jarvinen05] [paper][nc-pdf]

## 2. The argument that building a system is research

**A taxonomy of research.** The paper opens with the charge it answers: "the value of _system development_ as a research methodology has been questioned." It takes Blake's definition of research, a "systematic, intensive study directed toward fuller scientific knowledge of the subject studied", and reviews five classifications: basic and applied; scientific and engineering; evaluative and developmental; research and development; formulative and verificational. [p. 90][nc-pdf] Of the engineering approach: "the artistry of design and the spirit of 'making something work' are also essential." Of developmental research: "without research efforts directed toward developing new solutions and systems, there would be little opportunity for evaluative research." [p. 90][nc-pdf] The conclusion: "The idea of system development as a research methodology fits comfortably into the category of applied science and belongs to the engineering, developmental, and formulative types of research." [p. 91][nc-pdf]

**A system as proof.** The paper takes the view that "research follows a pattern of 'problem, hypothesis, analysis, argument.'" The analysis "may take forms as varied as formal proofs, developed systems, and opinion surveys". Then [p. 91][nc-pdf]:

> "Note that this view of _research methodology_ permits system development to be a perfectly acceptable piece of evidence (artifact) in support of a 'proof,' where proof is taken to be any convincing argument in support of a worthwhile hypothesis. System development could be thought of as a 'proof-by-demonstration.'"

Step 1 of the process says when to reach for it: "When the proposed solution of the research problem cannot be proven mathematically and tested empirically, or if it proposes a new way of doing things, researchers may elect to develop a system to demonstrate the validity of the solution, based on the suggested new methods, techniques, or design. This approach is equivalent to a proof-by-demonstration." [p. 98][nc-pdf]

**Research domain and methodology.** Figure 1, "A Framework of Research", has two boxes. The research process applies valid research methodologies and works to understand the research domains. The body of knowledge holds knowledge of research methodologies and of research domains. Results feed back into the body of knowledge. [pp. 91–92][nc-pdf] "A _research domain_ is the subject matter under study in a research project. A _research methodology_ consists of the combination of the process, methods, and tools that are used in conducting research in a research domain." [p. 91][nc-pdf] This is the "dual nature" of the HICSS abstract: systems development is both.

**Concept, development, impact.** "A concept with wide-ranging applicability will go through a research life cycle of the form: concept—development—impact." [p. 92][nc-pdf] "The pivotal role of system development in this scheme is the result of the fact that the developed system serves both as a proof-of-concept for the fundamental research and provides an artifact that becomes the focus of expanded and continuing research." [p. 92][nc-pdf] And [pp. 93–94][nc-pdf]:

> "Concepts alone do not ensure a system's survival. Systems must be developed in order to test and measure the underlying concepts. Systems development is therefore a key element of IS research. Research methodologies, such as laboratory experiments, surveys, and mathematical modeling, are very useful, but not sufficient by themselves to form a well-grounded IS research program. […] It suggests that 'theories' are needed to identify what broad classes of things can be automated, 'instantiations' are needed to provide a continuing test bed for the theories, and that 'evaluations' of particular instances (systems) are needed to quantify success or failure of a system in both technical and social terms. Systems development provides the exploration and synthesis of available technologies that produces the artifact (system) that is central to this process. The artifact that results from systems development functions as a bridge between the technological research, which we have referred to as the 'concept' stage, and the social research, which we have referred to as the 'impact' stage."

The paper notes that Benbasat's and Galliers and Land's classifications of IS research methods both left systems development out. [p. 92][nc-pdf]

**Four historical cases.** Section 3 argues that "the project lifecycle model of research is by no means unique to information systems", using four examples: the Wright brothers' airplane, built from basic research into the airfoil and the engine; memory management, where Denning's working-set model came from observing a paging system MIT students had built; the transistor's effect on existing electronic devices; and electronic mail and group decision support systems, which made empirical CSCW research possible. [pp. 96–97][nc-pdf] "We maintain that all of these examples showcase the importance of systems development as the focal point of the multimethodological approach to successful research." [p. 97][nc-pdf]

**Not enough on its own.** The same paper limits its claim twice. "It is extremely important that other research methodologies be employed to support systems development efforts, because the development of a software system by itself usually is not considered a serious IS research project (in the academic sense)." [p. 95][nc-pdf] And the conclusion opens: "Building a system in and of itself does not constitute research. The synthesis and expression of new technologies and new concepts in a tangible product, however, can act as both the fulfillment of the contributing basic research and as an impetus to continuing research." [p. 103][nc-pdf]

## 3. The five-step process and its research issues

Section 4 defines methodology, after Bailey, as the philosophy of the research process that "includes the assumptions and values that serve as a rationale for research and the standards or criteria the researcher uses for interpreting data and reaching a conclusion". It sets the six-step social-science process beside it (choose the problem, state hypotheses, formulate the design, gather data, analyze data, interpret results) and says Figure 3 "is intended to include elements of both the social and engineering approaches as a token of their compatibility". [p. 97][nc-pdf] Systems development may be "a 'super-methodology'" that "actually contains a hierarchy of identifiable 'sub-methodologies.'" [p. 98][nc-pdf]

Figure 3, "A Process for Systems Development Research", verbatim [p. 98][nc-pdf]:

| Research step                       | Research issues                                                                                                                                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Construct a Conceptual Framework | State a meaningful research question. Investigate the system functionalities and requirements. Understand the system building processes/procedures. Study relevant disciplines for new approaches and ideas                                                          |
| 2. Develop a System Architecture    | Develop a unique architecture design for extensibility, modularity, etc. Define functionalities of system components and interrelationships among them                                                                                                               |
| 3. Analyze & Design the System      | Design the database/knowledge base schema and processes to carry out system functions. Develop alternative solutions and choose one solution                                                                                                                         |
| 4. Build the (Prototype) System     | Learn about the concepts, framework, and design through the system building process. Gain insight about the problems and the complexity of the system                                                                                                                |
| 5. Observe & Evaluate the System    | Observe the use of the system by case studies and field studies. Evaluate the system by laboratory experiments or field experiments. Develop new theories/models based on the observation and experimentation of the system's usage. Consolidate experiences learned |

The figure numbers nothing; the numbers are the text's. [pp. 98–100][nc-pdf]

**Iteration.** In the figure, arrows run down from each step to the next, and a line on the left joins the steps, with arrows that let any later step return to an earlier one. [p. 98][nc-pdf] The text adds: "Development is an evolutionary process. Experiences gained from developing the system usually lead to further development of the system, or even the discovery of a new theory to explain newly observed phenomena." [p. 100][nc-pdf] Venable et al. read it the same way: "essentially linear in nature", with the ability "to cycle back to an earlier step at any point in the process". [p. 3][venable17]

**What the text says about each step** [pp. 98–101][nc-pdf]:

1. **Construct a conceptual framework.** "Researchers should justify the significance of the research questions pursued. An ideal research problem is one that is new, creative, and important in the field." "A clear definition of the research problem provides a focus for the research throughout the development process. The research question should be discussed in the context of an appropriate conceptual framework. Various disciplines should also be explored to find additional approaches and ideas that could be incorporated in the new system." The framework leads to theory building of four kinds, each with an example: declare the "truth" (Dijkstra's "go to statement considered harmful"), formulate a concept or framework, construct a method (Parnas on modularity, Booch on object-oriented development), and develop a theory (Halstead's software science).
2. **Develop a system architecture.** "A system architecture provides a road map for the systems building process." "In the development type of research, researchers must identify the constraints imposed by the environment, state the objectives of the development efforts (i.e., the focus of the research), and define the functionalities of the resulting system to achieve the stated objectives. Requirements should be defined so that they are measurable and thus can be validated at the evaluation stage." "In the development type of research, researchers usually do not formulate an explicit hypothesis, but they do make assumptions about the research domain and the technical environment for developing the system."
3. **Analyze and design the system.** Requirements may come from the researcher or "partially by the research sponsor's requests". Design "involves the understanding of the studied domain, the application of relevant scientific and technical knowledge, the creation of various alternatives, and the synthesis and evaluation of proposed alternative solutions." Module and function specifications come "after alternatives have been proposed and explored and final design decisions have been made."
4. **Build the system.** "Implementation of a system is used to demonstrate the feasibility of the design and the usability of the functionalities of a system development research project. The process of implementing a working system can provide researchers with insights into the advantages and disadvantages of the concepts, the frameworks, and the chosen design alternatives." "Empirical studies of the functionality and the usability of a system can only be performed after it has been built."
5. **Experiment, observe, and evaluate the system.** "Once the system is built, researchers can test its performance and usability as stated in the requirement definition phase, as well as observe its impacts on individuals, groups, or organizations. The test results should be interpreted and evaluated based on the conceptual framework and the requirements of the system defined at the earlier stages." Experimentation (Basili, Selby and Hutchens's framework for software engineering experiments) and observation (surveys, case studies) are the two routes. "Developing a system is learning by doing. Knowledge gained from the development process can be consolidated into a case study that describes the rationale, process, and experiences learned from developing a system." Researchers who run such a case study "are usually actively participating in the development or implementation of a system. Such involvement is considered action research". [pp. 100–101][nc-pdf]

**A second five-stage list.** The paper also describes systems development itself, as one of the four strategies, as "five stages: concept design, constructing the architecture of the system, prototyping, product development, and technology transfer", after Curtis. "Much systems development research stops at this stage [prototyping], because it fails to meet initial expectations." [p. 95][nc-pdf] This is a product life cycle, not the research process of Figure 3; summaries that count six steps, or mix stage names, may be merging the two.

**Where the steps sit in DSR terms.** Peffers et al. 2007 say that Nunamaker et al. subdivide design and development "into more discrete activities", and that their process includes both a demonstration phase and a formal evaluation phase: "Eekels and Roozenburg[14] and Nunamaker et al. [33] include both of these phases." [p. 13][peffers07]

## 4. The multimethodological framework

Figure 2, "A Multimethodological Approach to IS Research" [p. 94][nc-pdf]:

- **Theory building**: conceptual frameworks, mathematical models, methods
- **Systems development** (centre): prototyping, product development, technology transfer
- **Experimentation**: computer simulations, field experiments, lab experiments
- **Observation**: case studies, survey studies, field studies

Two-way arrows join systems development to each of the other three, and an outer ring of arrows joins theory building, experimentation and observation to one another. [p. 94][nc-pdf]

The text describes each strategy [pp. 94–95][nc-pdf]:

- **Theory building** "includes development of new ideas and concepts, and construction of conceptual frameworks, new methods, or models". Its outcomes "often display limited practical relevance"; it "contributes to the body of knowledge in a research domain but produces nothing (no system) that takes advantage of this new knowledge."
- **Experimentation** "straddles the gulf between theory building and observation", looking backward to validate theories or forward to acceptance and technology transfer. "Experimental designs are guided by theories and facilitated by systems development."
- **Observation** (case studies, field studies, sample surveys) is used "when relatively little is known". "Researchers are expected to report sufficient contextual and environmental conditions of their research to enable other researchers to judge the limitations of the conclusions."
- **Systems development** is "the hub of research that interacts with other research methodologies to form an integrated and dynamic research program. In IS research, no one research methodology should be regarded as the preeminent research paradigm, because no one research methodology is sufficient by itself." Where several apply, "they appear to be complementary, providing valuable feedback to one another". [pp. 95–96][nc-pdf]

Section 6 applies the framework to the University of Arizona's group decision support systems (GDSS) research: conceptual frameworks and theory building, system development reports, field studies at IBM, and experiments on electronic meeting systems. [pp. 102–103][nc-pdf]

Peffers et al. 2007 summarize the framework as "a multimethodological approach that would include 1) theory building, 2) systems development, 3) experimentation and 4) observations." [p. 4][peffers07] Burstein and Gregor redraw Figure 2 and read it as making systems development "a natural intermediate step linking basic and applied research". [pp. 124–125][bg99]

## 5. When building a system counts as research

At the end of the process section, after the remark on action research, the paper sets five criteria [p. 101][nc-pdf]:

> "The use of system development as a research methodology in IS should conform to five criteria: (1) the purpose is to study an important phenomenon in areas of information systems through system building, (2) the results make a significant contribution to the domain, (3) the system is testable against all the stated objectives and requirements, (4) the new system can provide better solutions to IS problems than existing systems, and (5) experience and design expertise gained from building the system can be generalized for future use."

Section 5 adds the goals of software engineering research, which it treats as "the basic method" of systems development research. "In addition to building a system in order to demonstrate its feasibility", these are "(1) measuring properties of systems, (2) improving systems performance, (3) developing formal models of application domains, (4) using specification languages to describe systems behaviors, (5) improving prior systems, and (6) reviewing and synthesizing prior research work". [p. 102][nc-pdf]

Burstein and Gregor say the SD literature has little explicit discussion of evaluation, "An exception is Nunamaker et al. (1990-91)", and build their own criteria on these five (§6.2). [p. 127][bg99]

Hevner et al. set a comparable bar for instantiations, in their own words: "Such a result is significant IS research only if there is a serious question about the ability to construct such an artifact, there is uncertainty about its ability to perform appropriately, and the automated task is important to the IS community." [p. 84][hevner04]

## 6. Related originator texts

### 6.1 Nunamaker & Chen 1990 (HICSS)

Only the abstract was reachable (§1.2). It contains the developmental/engineering/formulative classification, the "dual nature" of systems development as both method and domain, and "a framework to classify IS research domain and various research methodologies in studying systems development", which the JMIS abstract does not mention. [HICSS abstract][nc-hicss-oa] The Blake definition of development is quoted from its p. 631 by Burstein & Gregor [p. 124][bg99]; the JMIS version carries the same definition on p. 90 (§1.3).

### 6.2 Burstein & Gregor 1999 (ACIS)

**Read in full.** The paper's claim: "SD is seen as a natural intermediate step linking basic and applied research and as a form of action research", and so action research supplies "useful criteria for the conduct and evaluation of SD research". [abstract, p. 122][bg99]

**Why action research.** "When a method or system in SD work is developed and evaluated by the researcher in a social context then this work can also be regarded as a form of action research." [p. 123][bg99] Building and introducing a system changes the organization, and "the researcher/developer/owner of this technology will carry certain views and values through the IS project." [p. 127][bg99]

**The problem they answer.** They quote Weber (1987) on design research papers: "Typically the paper contains no theory, no hypotheses, no experimental design, and no data analysis. Traditional evaluation criteria cannot be used. The paper's contribution inevitably requires an inherently subjective evaluation (p. 9)." [p. 127][bg99]

**Their five criteria**, "taken in part from Miles and Huberman (1994)", with selected questions [pp. 128–129][bg99]:

1. **Significance.** "Does the study have theoretical significance? Is it theory-building or theory-testing?" "Does the study have practical significance? Will it contribute to the building of 'better' systems?" A new system "should be faster, more efficient, more elegant, or have some other feature that makes it a superior solution", and the author should "demonstrate how their proposed new method improves on these known methods (if they exist)."
2. **Internal validity.** For the system: "Does the method work? Does it meet its stated objectives and requirements?", "Were any predictions made in the study about the method, and how accurate were they?", "Have rival methods been actively considered?" For its evaluation: "Was negative evidence concerning the worth of the method sought for or found?", "Has sufficient evidence for claims about the system's worth been presented?"
3. **External validity.** "Are the methods, processes and outcomes described in conclusions generic enough to be applicable in other settings?", "Does the researcher define the scope and boundaries of reasonable generalization from the study?", "Is the transferable theory from the study made explicit?"
4. **Objectivity/Confirmability.** "Has the researcher been explicit and as self-aware as possible about personal assumptions, values and biases? … is there a likelihood of bias if people testing a system or method are aware of the identity of the developer?"
5. **Reliability/Dependability/Auditability.** "Are the research questions clear?", "Is the researcher's role and status explicitly described", "Are basic constructs clearly specified?"

They apply the criteria to Datta (1998, _ISR_). It met most of them but did not "address the question of possible bias on the part of the researcher". [pp. 130–131][bg99]

### 6.3 Nunamaker et al. 2015, "The Last Research Mile", and the special-issue editorial

**Only the abstract of the paper was read.** It describes three stages beyond the lab: "proof-of-concept research to demonstrate the functional feasibility of a solution; proof-of-value research to investigate whether a solution can create value across a variety of conditions; and proof-of-use research to address complex issues of operational feasibility. The last research mile ends only when practitioners routinely use a solution in the field." It opens against stopping early: "From our desk chairs it may be tempting to work up an idea, build a quick prototype, test it in a lab, and say, 'Our work here is done; the rest is merely details.'" It argues that going the last mile "negates the assumption that one must trade off rigor and relevance". [JMIS abstract][lrm15] Its key words include "design science" and "systems research". Whether the body cites the 1990 paper could not be checked. Its Crossref reference list names other Nunamaker papers (1976, 1987, 1997, 2011, 2012) but has several entries with no metadata. [Crossref][lrm-refs]

**The guest editors' introduction was read in full.** Nunamaker co-wrote it with Briggs and Giboney. It names the mode "applied science/engineering research (AS/E)" and treats design science as one form of it: "In information systems, for example, design science research prescribes a high-level process for conducting AS/E research streams centered on the designed artifacts". [ed. 2015][ed15] Its list of AS/E goals is close to the five SDR steps, widened to classes of problems [ed. 2015][ed15]:

> "To discover and describe important classes of unsolved problems in the field / To derive generalizable requirements for solutions to classes of unsolved problems / To design generalizable solutions for classes of unsolved problems / To develop exemplar instances of generalizable solutions / To test the degree to which exemplar instances solve the classes of unsolved problems / To create design theories—bodies of knowledge that practitioners can use to develop their own instances of a generalizable solution"

Its standards of rigor: "Researchers must address not a single local problem but a class of problems. The researchers must argue the importance of the class of problems and must demonstrate that the problem remains unsolved. […] Exemplar instances of the solution must be sufficiently complete and robust that its efficacy can be demonstrated. Tests of the solution must make it logically possible to determine the degree to which the solution improves outcomes of interest." [ed. 2015][ed15] The 1990 paper had no design-theory output (§8). This text adds one.

## 7. SDR and design science research

### 7.1 Who cites Nunamaker et al., and for what

**Hevner et al. 2004** cite the paper three times as "Nunamaker et al. 1991a" (the reference resolves to the JMIS article [Crossref][hevner-refs]):

- In defining IT artifacts: "IT artifacts are broadly defined as constructs (vocabulary and symbols), models (abstractions and representations), methods (algorithms and practices), and instantiations (implemented and prototype systems). […] (March and Smith 1995; Nunamaker et al. 1991a)." [p. 77][hevner04]
- On what building teaches: "the process of constructing and exercising innovative IT artifacts enable design-science researchers to understand the problem addressed by the artifact and the feasibility of their approach to its solution (Nunamaker et al. 1991a)." [p. 77][hevner04]
- On instantiations: "Artifact instantiation demonstrates feasibility both of the design process and of the designed product. […] It provides 'proof by construction' (Nunamaker 1991a)." [p. 84][hevner04] The phrase is Hevner et al.'s; the paper says "proof-by-demonstration" (§1.3).
- The first two uses fit the paper's argument: building teaches researchers "the advantages and disadvantages of the concepts, the frameworks, and the chosen design alternatives" [p. 100][nc-pdf]. The four artifact types are March and Smith's; the paper has only "theories", "instantiations" and "evaluations" [p. 93][nc-pdf].

They cite Nunamaker's GDSS work separately (1991b, 1996) as an example of a research stream with design and behavioural parts. [p. 91][hevner04]

**Peffers et al. 2007** place the paper among "Three papers from the early 1990s [31, 33, 55]" that "introduced DS research to the IS community". [p. 4][peffers07] Their verdict is mixed: "Nunamaker et al. [33] provide an abstract model connecting aspects of design research, but leave the actual process for conducting it to the researcher's inference." [p. 9][peffers07] It is one of the seven sources in Table 1 from which they synthesized the DSRM, and they report that its "five-step methodology can be mapped roughly to the DSRM process". [p. 31][peffers07] They also cite Adams and Courtney's "extension of Nunamaker et al.'s [33] system development research methodology via inclusion of action research or grounded theory". [p. 10][peffers07]

**Peffers et al. 2006** (DESRIST) are blunter: "Nunamaker, Chen, and Purdin's (1991) system development research methodology is far more general in its objectives than the DS process even though their methodology is focused on system building activities, rather than research processes, its five-step methodology can be mapped roughly to the DS process." [p. 19][peffers06]

**March & Smith 1995: unresolved.** The paper was not read. Its Crossref reference list has 75 entries and none is attributed to Nunamaker, but several have no author metadata, so this proves nothing either way. [Crossref][ms95-refs] What Hevner et al. (March is a co-author) take from it: "March and Smith (1995) identify two design processes and four design artifacts produced by design-science research in IS. The two processes are build and evaluate. The artifacts are constructs, models, methods, and instantiations." [Hevner et al. p. 78][hevner04] Secondary summaries add two natural-science activities, theorize and justify. That was not checked against the paper.

**Venable et al. 2017** call it "The first significant paper in this genre" and treat it as the first of six DSR methodologies. [p. 2][venable17]

### 7.2 Where they agree and where they differ

The DSR column is from Hevner et al. (H) and Peffers et al. 2007 (P). The SDR column is from the paper unless it names another source.

| Aspect                | SDR (Nunamaker et al.)                                                                                                                                                                                                                                               | DSR                                                                                                                                                                                                                                                                                                                                                                                                        |
| --------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| What is built         | A system; the step names are about a system ("Build the (Prototype) System"). Venable et al.: choose SDRM "If you know that the artefact outcome of your research should be an IT system" [p. 9][venable17]                                                          | "a viable artifact in the form of a construct, a model, a method, or an instantiation" (H, Guideline 1, [p. 83][hevner04]); excludes "people or elements of organizations" ([p. 82][hevner04]); P: "any designed object in which a research contribution is embedded in the design" [p. 13][peffers07]                                                                                                     |
| Place of the artifact | Hub linking theory building, experimentation and observation (§4)                                                                                                                                                                                                    | One side of a cycle with behavioural science: "The goal of behavioral-science research is truth. The goal of design-science research is utility. […] truth and utility are inseparable" (H, [p. 80][hevner04])                                                                                                                                                                                             |
| When it is research   | Five criteria, p. 101 (§5)                                                                                                                                                                                                                                           | "The key differentiator between routine design and design research is the clear identification of a contribution to the archival knowledge base of foundations and methodologies" (H, [p. 81][hevner04])                                                                                                                                                                                                   |
| Contribution          | Contribution to the domain; better than existing systems; generalizable "experience and design expertise" (§5)                                                                                                                                                       | Design artifact, foundations, and/or methodologies; "The ultimate assessment for any research is, 'What are the new and interesting contributions?'" (H, Guideline 4, [p. 87][hevner04])                                                                                                                                                                                                                   |
| Evaluation            | Step 5: case and field studies, lab or field experiments; criterion 3, testable against all stated objectives                                                                                                                                                        | "The utility, quality, and efficacy of a design artifact must be rigorously demonstrated via well-executed evaluation methods" (H, Guideline 3); five classes in Table 2: observational, analytical, experimental, testing, descriptive (H, [pp. 85–86][hevner04]); P separates Demonstration from Evaluation, which compares "the objectives of a solution to actual observed results" [p. 13][peffers07] |
| Rigor                 | Not named as such. Step 2: requirements "measurable and thus can be validated at the evaluation stage"; observers should report context so others can "judge the limitations of the conclusions" [pp. 95, 99][nc-pdf]. B&G add validity criteria (§6.2)              | "rigor is derived from the effective use of the knowledge base—theoretical foundations and research methodologies" (H, Guideline 5, [p. 88][hevner04]); "the principal aim is to determine how well an artifact works, not to theorize about or prove anything about why the artifact works" ([p. 88][hevner04])                                                                                           |
| Process and iteration | Five steps, linear with returns to earlier steps (§3)                                                                                                                                                                                                                | H: "Design as a Search Process", a generate/test cycle (Guideline 6, [p. 88][hevner04]). P: six activities "in a nominally sequential order", with four entry points (problem-, objective-, design-and-development- and client/context-centred) [pp. 14–15][peffers07]                                                                                                                                     |
| Problem source        | "An ideal research problem is one that is new, creative, and important in the field"; requirements may come from "the research sponsor's requests" [pp. 98–99][nc-pdf]. Venable et al.: "largely treats problems as coming from the literature" [pp. 8–9][venable17] | H: "important and relevant business problems" (Guideline 2, [p. 83][hevner04]). P: Activity 1, "Define the specific research problem and justify the value of a solution" [p. 12][peffers07]                                                                                                                                                                                                               |
| Communication         | Not a step. Step 5 suggests consolidating experience "into a case study that describes the rationale, process, and experiences learned" [p. 100][nc-pdf]                                                                                                             | H: Guideline 7, to "technology-oriented as well as management-oriented audiences" [p. 83][hevner04]; P: Activity 6, and the process can "structure the paper" [p. 14][peffers07]                                                                                                                                                                                                                           |
| Theory output         | Step 5 includes "Develop new theories/models"; step 1 names four kinds of theory building [pp. 98–99][nc-pdf]. Venable et al. list the output as "Artefact" only [p. 8][venable17]                                                                                   | H and P: artifact. Later strands (DSRPM, ADR, and the 2015 editorial) add design theory [Venable et al. p. 8][venable17] [ed. 2015][ed15]                                                                                                                                                                                                                                                                  |

**Where they agree.** Building is a legitimate route to knowledge. The artifact must be evaluated against its objectives. It must be better than what exists, or solve something unsolved. What was learned must generalize. The work is iterative. Both need behavioural methods to study the artifact in use (SDR's observation and experimentation, Hevner et al.'s "complementary research cycle").

**Where they differ.** DSR makes the artifact concept broader and abstract (constructs, models, methods, instantiations, not only systems). It names the contribution test explicitly: routine design versus research. It provides a catalogue of evaluation methods. In Peffers et al. it adds demonstration and communication as separate activities. SDR is an IS-system building process with research issues attached. Peffers et al. 2006 see that as its weakness (§8).

## 8. Criticisms and limitations

None of the sources read is a paper-length critique of SDR. The points below come from the papers that build on it, checked against the original where it bears on them.

1. **No researcher, no paradigm.** "Nunamaker et al. (1990-91) do not emphasize the role of the researcher in this cycle. Neither do they argue for a particular philosophical approach (that is, positivist, interpretive, or critical)". [Burstein & Gregor p. 126][bg99] That is fair as far as it goes: the paper mentions the researcher's role once, when it says a researcher who takes part in building and reports a case study is doing action research. [p. 101][nc-pdf] Burstein and Gregor's paper develops that remark. In SD work the developer is also the evaluator, so bias needs explicit treatment (§6.2, criterion 4).
2. **Thin evaluation guidance.** Burstein and Gregor find "little explicit discussion of how such work should be evaluated" beyond the five criteria, and build their own. [p. 127][bg99]
3. **A model, not a method.** Nunamaker et al. "leave the actual process for conducting it to the researcher's inference". [Peffers et al. 2007 p. 9][peffers07] It is "focused on system building activities, rather than research processes". [Peffers et al. 2006 p. 19][peffers06]
4. **Positivist, literature-driven, artifact-only.** The paper's framing supports the first label: it adopts "problem, hypothesis, analysis, argument" as the pattern of research [p. 91][nc-pdf]. Venable et al. classify SDRM as "Science, Objectivist, Positivist". It "largely treats problems as coming from the literature and focuses (positivist) evaluation using experiments", it has no specific client, and its only output is the artefact, not design theory. [pp. 7–9][venable17] They add that a user may still "adapt and use the methodology in accordance with" a different stance. [p. 9][venable17]
5. **Building is not automatically research.** The paper says so itself: "Building a system in and of itself does not constitute research" [p. 103][nc-pdf], and a software system built alone "usually is not considered a serious IS research project" [p. 95][nc-pdf]. Hevner et al.: "System building is then the routine application of the knowledge base to known problems." [p. 81][hevner04] Weber (1987, via Burstein & Gregor) saw "the 'lure of design and construction'" as inhibiting the discipline's progress. [p. 127][bg99] SDR's criteria (1), (2) and (4) are meant to guard against this, but they leave the bar to judgement.
6. **Stopping at the prototype.** Nunamaker's later work argues that research which stops at "a quick prototype, test it in a lab" leaves knowledge undiscovered, and adds proof-of-value and proof-of-use stages after proof-of-concept. [JMIS 2015 abstract][lrm15] The 1990 paper already sees the risk: "Much systems development research stops at this stage [prototyping], because it fails to meet initial expectations", and the stages after it are product development and technology transfer. [p. 95][nc-pdf] Its research process (Figure 3), though, ends at lab and field evaluation, which covers proof-of-concept at most. That last reading is this note's interpretation.

## 9. Mapping SDR and DSR onto this thesis (the note's own analysis)

**This section is interpretation, not a finding from the sources.** It rests on the repository at `6eb8b9f4`.

### 9.1 What the thesis contains now

The assignment's aim: a theoretical overview that "will describe the characteristics of local-first architecture and analyze its advantages and disadvantages compared to the traditional three-layered architecture", then a practical part on "designing and implementing a framework that adheres to local-first principles", demonstrated by a kanban board that "will support offline functionality, synchronize data seamlessly when a connection is restored, and enable real-time collaboration". The planned practical part has "Description of the Example Project", "Framework Architecture" and "Testing Strategy". [assignment][assignment]

The chapter order in [`main.tex`][thesis-main]: introduction (empty heading), key principles of local-first software, comparison with three-layered architecture, consistency models, replication topologies, CRDTs, a local-first Kanban board, design and implementation of Goodstate, conclusion (empty heading). The abstract is a TODO. There is no methodology chapter and no evaluation chapter. The assignment's "Testing Strategy" has no chapter yet. `main.tex` sets `\thesistype{Bachelor}`.

### 9.2 SDR's five steps

| SDR step and research issues                                                                     | Thesis material                                                                                                                                                                                                                                                                                                                                                                         | Status                                                                            |
| ------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 1. Conceptual framework: research question; functionalities and requirements; building processes | [Key principles][ch-principles] (seven principles that "serve as criteria for evaluating an application"; "An application is best assessed against all seven principles at once"), [comparison with three-layered architecture][ch-comparison], [consistency models][ch-consistency], [replication topologies][ch-replication], [CRDTs][ch-crdts]. Requirements: the assignment's three | Framework covered. **No stated research question**: the introduction is empty     |
| 2. System architecture: modular architecture; components and their relationships                 | [Design and implementation][ch-design]: "Architecture of the Kanban application" (C4 container diagram), the `Replica`/`SyncEngine` split, the sync-engine lifecycle figure. Package split under `packages/*`                                                                                                                                                                           | Covered                                                                           |
| 3. Analyze and design: schema and processes; alternative solutions, choose one                   | Schema-driven store and drafts ([design chapter][ch-design]). Alternatives and choices are recorded in 24 ADRs in [`docs/decisions`][decisions], none cited in the thesis                                                                                                                                                                                                               | Covered in the repository. The weighing of alternatives is not in the thesis      |
| 4. Build the prototype: learn through building; insight into complexity                          | `@goodstate/*` packages and the `examples/*` apps; the Kanban example ([kanban chapter][ch-kanban])                                                                                                                                                                                                                                                                                     | Built. What building taught is not written down as findings                       |
| 5. Observe and evaluate: case/field studies; lab/field experiments; new theories; lessons        | One observed scenario: Table "Status and priority of the same ticket on each device", sourced "Author's observation of the example application in two browser sessions" ([kanban chapter][ch-kanban]). The repo has 54 `*.test.ts` files and 4 `*.bench.ts` files run by CodSpeed in CI ([workflow][bench-workflow]); the thesis does not mention them                                  | **Mostly missing.** A demonstration exists; evaluation and lessons learned do not |

### 9.3 DSRM's six activities (Peffers et al. 2007)

| DSRM activity                         | Thesis material                                                                                         | Status                                                   |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| 1. Problem identification, motivation | Key principles chapter; the comparison chapter's server-centred baseline                                | Material exists; no problem statement in an introduction |
| 2. Objectives of a solution           | Assignment: offline use, sync on reconnect, real-time collaboration; the seven principles               | Stated in the assignment, not in the thesis              |
| 3. Design and development             | Design and implementation chapter; the packages                                                         | Covered                                                  |
| 4. Demonstration                      | The Kanban scenario (Alice offline, Bob online, both edits survive)                                     | Covered for one scenario                                 |
| 5. Evaluation                         | None                                                                                                    | Missing                                                  |
| 6. Communication                      | The thesis itself; Peffers et al. suggest using the process to "structure the paper" [p. 14][peffers07] | In progress                                              |

The comparison with three-layered architecture is an analytical argument, close to Hevner et al.'s "Architecture Analysis: Study fit of artifact into technical IS architecture" or "Informed Argument". [Table 2, p. 86][hevner04] As written, it compares two designs of a task board in general terms. It does not compare Goodstate itself against a three-layered implementation.

### 9.4 What an evaluation section would need

Each point below names the criterion it answers.

1. **A research question and objectives to evaluate against.** SDR step 1 ("State a meaningful research question") and Burstein & Gregor's "Are the research questions clear?" The objectives already exist: the assignment's three requirements and the seven principles, which the thesis itself calls evaluation criteria. SDR criterion (3), "testable against all the stated objectives and requirements", and DSRM Activity 5, comparing "the objectives of a solution to actual observed results". SDR step 2 asks for the requirements to be "measurable and thus can be validated at the evaluation stage" [p. 99][nc-pdf]: "seamless" synchronization and "real-time" collaboration would need a measurable form (for example, convergence after reconnecting, or update latency between two clients).
2. **Named evaluation methods matched to each claim.** Hevner et al.'s Table 2 [p. 86][hevner04] lists methods the repository already partly supports: _testing_ (functional and structural, e.g. the unit tests and coverage); _analytical, dynamic analysis_ (performance, e.g. the CodSpeed benchmarks); _experimental, controlled experiment_ (e.g. scripted partitions and reconnections across replicas, measuring convergence); _descriptive, scenarios_ (the Kanban scenario, which Hevner et al. say "should only be used for especially innovative artifacts for which other forms of evaluation may not be feasible" [p. 86][hevner04]). SDR step 5 names lab/field experiments and case/field studies, and asks researchers to "test its performance and usability as stated in the requirement definition phase" [p. 100][nc-pdf], so a small user study or a field deployment would fit it, but neither exists now.
3. **A comparison with existing solutions.** SDR criterion (4), "better solutions to IS problems than existing systems"; Burstein & Gregor, "Have rival methods been actively considered?" The candidates are the three-layered baseline the thesis already describes and existing local-first or CRDT libraries. The essay the thesis relies on scores technologies against the seven ideals with ✓/—/✗ ([Local-first software](local-first-software.md) §3), and that format could be reused for Goodstate.
4. **The author's role and possible bias.** The author designed, built and evaluated the library. Burstein & Gregor's objectivity criterion asks for this to be stated (§6.2, criterion 4).
5. **Generalizable lessons.** SDR criterion (5), "experience and design expertise gained from building the system can be generalized for future use", and step 5's "Consolidate experiences learned", which the paper suggests writing up as "a case study that describes the rationale, process, and experiences learned from developing a system" [p. 100][nc-pdf]. The ADRs are a ready source, as is the comparison chapter's discussion of global constraints offline.
6. **A stated contribution beyond routine design** if the thesis frames itself as DSR. Hevner et al.'s routine-design test [p. 81][hevner04] means stating what Goodstate adds that existing libraries do not (for example, the thesis's claim that developers edit ordinary TypeScript values and never choose a CRDT). Under SDR the corresponding bar is criteria (1), (2) and (4).

**Choosing between them.** Venable et al.'s rule O/P-1, "If you know that the artefact outcome of your research should be an IT system Then choose SDRM", fits a thesis whose practical part is a library and an example app. [p. 9][venable17] Peffers et al.'s DSRM fits the write-up better: its six activities map onto chapters, and it separates demonstration (which exists) from evaluation (which does not). Either way, the missing pieces are the same: a research question in the introduction, a method section that names the framework, and an evaluation chapter.

---

## BibTeX

These entries follow the style of [`bibliography.bib`][bib]. Entries for papers read only as abstracts are marked as such in the source table. Cite them for what the abstract says, or check the full text first.

```bibtex
@article{systems-development-in-is-research,
	author = {Nunamaker, Jay F., Jr. and Chen, Minder and Purdin, Titus D. M.},
	title = {Systems Development in Information Systems Research},
	journal = {Journal of Management Information Systems},
	volume = {7},
	number = {3},
	pages = {89--106},
	year = {1990},
	doi = {10.1080/07421222.1990.11517898},
}
@inproceedings{systems-development-in-is-research-hicss,
	author = {Nunamaker, Jay F., Jr. and Chen, Minder},
	title = {Systems development in information systems research},
	booktitle = {Proceedings of the Twenty-Third Annual Hawaii International Conference on System Sciences},
	eventtitle = {HICSS-23},
	venue = {Kailua-Kona, HI, USA},
	volume = {3},
	publisher = {IEEE},
	year = {1990},
	pages = {631--640},
	doi = {10.1109/HICSS.1990.205401},
}
@inproceedings{systems-development-action-research,
	author = {Burstein, Frada and Gregor, Shirley},
	title = {The Systems Development or Engineering Approach to Research in Information Systems: An Action Research Perspective},
	booktitle = {Proceedings of the 10th Australasian Conference on Information Systems},
	eventtitle = {ACIS 1999},
	venue = {Wellington, New Zealand},
	year = {1999},
	pages = {122--134},
	doi = {10.4225/03/57DA300758D88},
}
@article{last-research-mile,
	author = {Nunamaker, Jay F., Jr. and Briggs, Robert O. and Derrick, Douglas C. and Schwabe, Gerhard},
	title = {The Last Research Mile: Achieving Both Rigor and Relevance in Information Systems Research},
	journal = {Journal of Management Information Systems},
	volume = {32},
	number = {3},
	pages = {10--47},
	year = {2015},
	doi = {10.1080/07421222.2015.1094961},
}
@article{applied-science-engineering-research,
	author = {Briggs, Robert O. and Nunamaker, Jay F., Jr. and Giboney, Justin S.},
	title = {Guest Editors' Introduction: On the Contributions of Applied Science/Engineering Research to Information Systems},
	journal = {Journal of Management Information Systems},
	volume = {32},
	number = {3},
	pages = {3--9},
	year = {2015},
	doi = {10.1080/07421222.2015.1094955},
}
@article{design-science-in-is-research,
	author = {Hevner, Alan R. and March, Salvatore T. and Park, Jinsoo and Ram, Sudha},
	title = {Design Science in Information Systems Research},
	journal = {MIS Quarterly},
	volume = {28},
	number = {1},
	pages = {75--105},
	year = {2004},
	doi = {10.2307/25148625},
}
@article{design-science-research-methodology,
	author = {Peffers, Ken and Tuunanen, Tuure and Rothenberger, Marcus A. and Chatterjee, Samir},
	title = {A Design Science Research Methodology for Information Systems Research},
	journal = {Journal of Management Information Systems},
	volume = {24},
	number = {3},
	pages = {45--77},
	year = {2007},
	doi = {10.2753/MIS0742-1222240302},
}
@article{design-and-natural-science-research,
	author = {March, Salvatore T. and Smith, Gerald F.},
	title = {Design and natural science research on information technology},
	journal = {Decision Support Systems},
	volume = {15},
	number = {4},
	pages = {251--266},
	year = {1995},
	doi = {10.1016/0167-9236(94)00041-2},
}
@inproceedings{choosing-a-dsr-methodology,
	author = {Venable, John R. and Pries-Heje, Jan and Baskerville, Richard},
	title = {Choosing a Design Science Research Methodology},
	booktitle = {Proceedings of the 28th Australasian Conference on Information Systems},
	eventtitle = {ACIS 2017},
	venue = {Hobart, Australia},
	publisher = {University of Tasmania},
	year = {2017},
	url = {https://rucforsk.ruc.dk/ws/files/61055477/ACIS2017_paper_255_FULL.pdf},
	urldate = {2026-12-13},
}
```

`booktitle` for ACIS 2017 assumes the 28th conference. The copy read says only "ACIS2017 Conference Proceeding University of Tasmania", so check the number before using it.

## 10. Open questions

- **Resolved by the original paper:** how Figure 3 draws iteration, the full statement of each step, "proof-by-demonstration" versus "proof by construction", and the page of the hub sentence (§1.3, §3, §4).
- **March & Smith's citations.** Whether they cite Nunamaker et al. needs the paper.
- **_The Last Research Mile_ body.** Whether it revisits the 1990 five-step process, and how, needs the full text (the UZH copy requires registration).

[nc-pdf]: ../../papers/systems-development-in-information-systems-research-nunamaker-et-al-1990.pdf
[nc-jmis]: https://jmis-web.org/articles/731
[nc-crossref]: https://api.crossref.org/works/10.1080/07421222.1990.11517898
[nc-hicss-oa]: https://api.openalex.org/works/doi:10.1109/HICSS.1990.205401
[nc-hicss-crossref]: https://api.crossref.org/works/10.1109/HICSS.1990.205401
[bg99]: https://bridges.monash.edu/articles/conference_contribution/The_systems_development_or_engineering_approach_to_research_in_information_systems_an_action_research_perspective/3830202
[lrm15]: https://jmis-web.org/articles/1257
[lrm-zora]: https://www.zora.uzh.ch/120811/
[lrm-refs]: https://api.crossref.org/works/10.1080/07421222.2015.1094961
[ed15]: https://jmis-web.org/articles/1256
[hevner04]: https://www.in.th-nuernberg.de/professors/Holl/Personal/Hevner_DesignScience_ISRes.pdf
[hevner04-am]: http://shawndra.pbworks.com/f/Design+Science+Research+in+Information+Systems.pdf
[hevner-refs]: https://api.crossref.org/works/10.2307/25148625
[peffers07]: https://wise.vub.ac.be/sites/default/files/thesis_info/Design_Science_Research_Methodology_2008.pdf
[peffers06]: https://arxiv.org/pdf/2006.02763
[venable17]: https://rucforsk.ruc.dk/ws/files/61055477/ACIS2017_paper_255_FULL.pdf
[jarvinen05]: https://trepo.tuni.fi/bitstream/handle/10024/65385/D-2005-2.pdf?sequence=1
[ms95-refs]: https://api.crossref.org/works/10.1016/0167-9236(94)00041-2
[diva-mau]: https://mau.diva-portal.org/smash/get/diva2:1480465/FULLTEXT01.pdf
[assignment]: ../../assignment/main.tex
[thesis-main]: ../../thesis/main.tex
[bib]: ../../thesis/bibliography.bib
[ch-principles]: ../../thesis/chapters/key-principles-of-local-first-software.tex
[ch-comparison]: ../../thesis/chapters/comparison-with-three-layered-architecture.tex
[ch-consistency]: ../../thesis/chapters/consistency-models.tex
[ch-replication]: ../../thesis/chapters/replication-topologies.tex
[ch-crdts]: ../../thesis/chapters/conflict-free-replicated-data-types.tex
[ch-kanban]: ../../thesis/chapters/a-local-first-kanban-board.tex
[ch-design]: ../../thesis/chapters/design-and-implementation-of-goodstate.tex
[decisions]: ../../decisions/
[bench-workflow]: ../../../.github/workflows/benchmark.yml
