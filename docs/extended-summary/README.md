# Extended summary

Build the standalone English summary of the [bachelor thesis](../thesis).

## Build

Run from `docs/extended-summary/` with `latexmk`, XeLaTeX, Biber and the Calibri font installed. See the [preamble](preamble.tex) and [build settings](.latexmkrc).

```sh
latexmk
```

Open `build/main.pdf` and check the following before printing.

## Print checklist

- [ ] English throughout, covering the whole thesis and its results.
- [ ] 4–6 standard pages of 1,800 characters each, including spaces.
- [ ] Title page with the university name, programme, Unicorn University logo, “Bachelor Thesis”, thesis title, author, supervisor and submission year.
- [ ] No remaining `\placeholder{…}` markers.
- [ ] A5, printed on both sides and enclosed loose with the thesis.

## Content

| Section                                                           | Length  | Include                                                                                                                |
| ----------------------------------------------------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------- |
| [Introduction](sections/introduction.tex)                         | 1 page  | Topic and objective, hypothesis or research questions                                                                  |
| [Methods](sections/methods.tex)                                   | ½ page  | Methods and steps leading to the results                                                                               |
| [Major sources](sections/major-sources.tex)                       | ½ page  | Up to 10 sources and how each contributed                                                                              |
| [Results and contribution](sections/results-and-contribution.tex) | 2 pages | Findings and contribution. Optionally compare with the assignment, explain scope changes and suggest further research. |
