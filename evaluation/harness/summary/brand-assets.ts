import { readFileSync } from "node:fs";

const repository = new URL("../../../", import.meta.url);

/** The brand files `summary.html` inlines, so it stays one self-contained file. */
export interface BrandAssets {
	tokens: string;
	wordmark: string;
	statusGlyphs: string;
}

/** Reads the design tokens, the wordmark and the status glyph font from the repository. */
export function loadBrandAssets(): BrandAssets {
	const tokens = readFileSync(new URL("docs/design/tokens.css", repository), "utf8");
	const wordmark = readFileSync(new URL("docs/design/assets/wordmark-positive.svg", repository), "utf8")
		.replace(/\s(width|height)="[^"]*"/g, "")
		.replace(/fill="#1c130c"/gi, 'fill="currentColor"')
		.replace("<svg ", '<svg class="wordmark" role="img" aria-label="Goodstate" ');
	const statusGlyphs = readFileSync(new URL("website/src/assets/fonts/status-glyphs.woff2", repository)).toString(
		"base64",
	);

	return { tokens, wordmark, statusGlyphs };
}
