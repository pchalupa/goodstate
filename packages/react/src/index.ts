import { useCallback, useDebugValue } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector";

import { equal } from "./equal";

/**
 * Source of the state {@link useQuery} reads, such as a `Store` from `@goodstate/store`.
 *
 * @example
 * import { type Queryable, useQuery } from "@goodstate/react";
 *
 * const useLanguage = (store: Queryable<{ readonly language: string }>) => useQuery(store, (state) => state.language);
 */
export interface Queryable<State> {
	/** Runs `selector` on the current state, which must stay the same object until the next change. */
	query<Result>(selector: (state: State) => Result): Result;
	/** Calls `listener` after each state change and returns the function that stops it. */
	onChange(listener: () => void): () => void;
}

/**
 * Returns what `selector` returns for the current state of `store`, and re-renders the component when that changes.
 *
 * Pass the same store on every render, because a new one starts at the schema defaults: create it at module level, or in
 * a `useState` initializer when one component owns it. While hydrating, it must hold the state the server rendered.
 *
 * Results are compared deeply through arrays and plain objects and with `Object.is` otherwise, so a selector can
 * build a new array or object without causing renders. For an equal result, it returns the previous object.
 *
 * @example
 * import { useQuery } from "@goodstate/react";
 *
 * const openTickets = useQuery(store, (state) => state.tickets.filter((ticket) => ticket.status !== "done"));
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
