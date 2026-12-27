import { isObject } from "@goodstate/guards/is-object";
import { isPlainObject } from "@goodstate/guards/is-plain-object";

/** Message `BroadcastConnector` posts on its channel. */
export interface EntriesMessage {
	type: "entries";
	entries: Record<string, unknown>;
}

/** Checks whether a channel message is an {@link EntriesMessage}, without checking the entries themselves. */
export function isEntriesMessage(value: unknown): value is EntriesMessage {
	return isObject(value) && value.type === "entries" && isPlainObject(value.entries);
}
