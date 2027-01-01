import { isObject } from "@goodstate/guards/is-object";
import { isPlainObject } from "@goodstate/guards/is-plain-object";

export interface EntriesMessage {
	type: "entries";
	entries: Record<string, unknown>;
}

/** Checks the message envelope only. The store validates individual entries. */
export function isEntriesMessage(value: unknown): value is EntriesMessage {
	return isObject(value) && value.type === "entries" && isPlainObject(value.entries);
}
