/** Writes a value as JSON for an error message, cut to 80 characters so no error prints a large value. */
export function preview(value: unknown): string {
	const text = String(JSON.stringify(value));

	if (text.length > 80) return `${text.slice(0, 80)}…`;

	return text;
}
