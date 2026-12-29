import { useSyncExternalStore } from "react";

import type { Inspectable } from "../inspectable";

/** Returns the whole state of `store` and re-renders on every change. */
export function useStore<State>(store: Inspectable<State>): State {
	const subscribe = (observer: () => void) => store.onChange(() => observer());
	const read = (): State => store.query((state) => state);

	return useSyncExternalStore(subscribe, read, read);
}
