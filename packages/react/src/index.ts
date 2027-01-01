import { useCallback, useDebugValue } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector";

import { equal } from "./equal";

/**
 * State source for {@link useQuery}, such as a Goodstate `Store`.
 *
 * @example
 * import { type Queryable, useQuery } from "@goodstate/react";
 *
 * const useLanguage = (store: Queryable<{ readonly language: string }>) => useQuery(store, (state) => state.language);
 */
export interface Queryable<State> {
	/** Keep the snapshot reference stable between changes. */
	query<Result>(selector: (state: State) => Result): Result;
	/** Notify after each change and return an unsubscribe function. */
	onChange(listener: () => void): () => void;
}

/**
 * Re-renders on store changes only when the selection differs. Equal results keep their reference.
 *
 * Arrays and plain objects compare deeply. Other values use `Object.is`. Keep the store stable across renders and
 * match the server state during hydration.
 *
 * @example
 * import { useQuery } from "@goodstate/react";
 *
 * function OpenCount() {
 * 	const open = useQuery(store, (state) => state.tickets.filter((ticket) => ticket.status !== "done"));
 * 	return open.length;
 * }
 */
export function useQuery<State, Result>(store: Queryable<State>, selector: (state: NoInfer<State>) => Result): Result {
	const subscribe = useCallback((listener: () => void) => store.onChange(listener), [store]);
	// TODO: Query whole store data. Strive for selected data only.
	const getSnapshot = useCallback(() => store.query((state) => state), [store]);
	// TODO: Aim for plain useSyncExternalStore hook.
	const result = useSyncExternalStoreWithSelector(subscribe, getSnapshot, getSnapshot, selector, equal);

	useDebugValue(result);

	return result;
}
