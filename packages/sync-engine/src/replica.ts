import type { Unsubscribe } from "@goodstate/observable/observable";

import type { Entries } from "./connector";

/** State a `SyncEngine` keeps in sync. */
export interface Replica {
	readonly schema: { readonly properties: Readonly<Record<string, unknown>> };

	encode(): { data: Entries };
	merge(entries: Entries): void;
	onChange(listener: (changes: Entries) => void): Unsubscribe;
}
