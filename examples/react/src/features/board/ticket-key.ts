/** Returns the display key of a ticket: `#` and the first four characters of its id. */
export function ticketKey(id: string): string {
	return `#${id.slice(0, 4)}`;
}
