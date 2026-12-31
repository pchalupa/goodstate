const rules: string[] = [];

let styleSheet: CSSStyleSheet | undefined;

/** Adds rules to the shared devtools style sheet. */
export const css = (strings: TemplateStringsArray, ...values: Array<string | number>): void => {
	rules.push(String.raw(strings, ...values));

	styleSheet?.replaceSync(rules.join(""));
};

/** Returns the shared devtools style sheet, created on first call from the rules added so far. */
export const getStyleSheet = (): CSSStyleSheet => {
	if (!styleSheet) {
		styleSheet = new CSSStyleSheet();
		styleSheet.replaceSync(rules.join(""));
	}

	return styleSheet;
};
