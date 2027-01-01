/** Keeps large values out of error messages. */
export function preview(value: unknown): string {
	const text = String(JSON.stringify(value));

	if (text.length > 80) return `${text.slice(0, 80)}…`;

	return text;
}
