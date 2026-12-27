import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";

/** A ticket as an encoded state holds it. */
export interface EncodedTicket {
	id: string;
	title: string;
	status: string;
	/** Estimate, a field only the next schema declares, or `null` when the ticket has none. */
	estimate: number | null;
}

/** Returns the value as a plain object, or `null`. */
export function recordOf(value: unknown): Record<string, unknown> | null {
	let record: Record<string, unknown> | null = null;

	if (isPlainObject(value)) record = value;

	return record;
}

/** Returns the `data` of the register stored under `name` in an encoded map. */
function registerData(data: Record<string, unknown>, name: string): unknown {
	return recordOf(data[name])?.data;
}

/** Collects every ticket found in an encoded state. */
export function encodedTicketsIn(value: unknown, found: EncodedTicket[] = []): EncodedTicket[] {
	const node = recordOf(value);

	if (isArray(value)) {
		for (const item of value) encodedTicketsIn(item, found);
	} else if (node) {
		const data = recordOf(node.data);

		if (data) {
			const id = registerData(data, "id");
			const title = registerData(data, "title");
			const status = registerData(data, "status");
			const hidden = registerData(data, "estimate");

			if (isString(id) && isString(title) && isString(status)) {
				let estimate: number | null = null;

				if (typeof hidden === "number") estimate = hidden;

				found.push({ id, title, status, estimate });
			}
		}

		for (const child of Object.values(node)) encodedTicketsIn(child, found);
	}

	return found;
}

/** Returns the ticket with `id` in an encoded state, or `null`. */
export function encodedTicket(encoded: unknown, id: string): EncodedTicket | null {
	return encodedTicketsIn(encoded).find((ticket) => ticket.id === id) ?? null;
}
