import type { Infer, Schema } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { useDebugValue } from "react";
import { useSyncExternalStoreWithSelector } from "use-sync-external-store/with-selector";

import { equal } from "./equal";

type ReadonlyData<Value> = {
	readonly [Key in keyof Value]: ReadonlyData<Value[Key]>;
};

type Mutate<Data> = (recipe: (draft: Data) => void) => void;

/**
 * Store and the hooks bound to it, as {@link createStore} returns them.
 *
 * @example
 * import { createStore, type ReactStore } from "@goodstate/react";
 *
 * export const board: ReactStore<typeof schema> = createStore(schema);
 */
export interface ReactStore<StoreSchema extends Schema> {
	/** Store the hooks read and write, for sync engines and code outside React. */
	store: Store<StoreSchema>;
	/**
	 * Returns what `selector` returns for the current state, and re-renders the component when that result changes.
	 *
	 * Results are compared deeply through arrays and plain objects and with `Object.is` otherwise, so a selector can
	 * build a new array or object without causing renders. For an equal result, it returns the previous object.
	 *
	 * @example
	 * const openTickets = useQuery((state) => state.tickets.filter((ticket) => ticket.status !== "done"));
	 */
	useQuery<Result>(selector: (data: ReadonlyData<Infer<StoreSchema>>) => Result): Result;
	/**
	 * Returns {@link Store.mutate} for this store, with the same identity on every render.
	 *
	 * @example
	 * const mutate = useMutation();
	 *
	 * const handleClick = () =>
	 * 	mutate((draft) => {
	 * 		draft.language = "cs";
	 * 	});
	 */
	useMutation(): Mutate<Infer<StoreSchema>>;
}

/**
 * Creates a {@link Store} for `schema` and the hooks bound to it.
 *
 * Call it once at module level: each call creates a separate store that starts at the schema defaults.
 *
 * @example
 * import { IndexDbConnector } from "@goodstate/indexdb-connector";
 * import { createStore } from "@goodstate/react";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * export const { store, useQuery, useMutation } = createStore(schema);
 *
 * new SyncEngine(store, new IndexDbConnector("my-app")).connect();
 */
export function createStore<StoreSchema extends Schema>(schema: StoreSchema): ReactStore<StoreSchema> {
	type Data = Infer<StoreSchema>;

	const store = new Store(schema);

	// TODO: Query whole store data. Strive for selected data only.
	const getSnapshot = () => store.query((data) => data);
	const subscribe = (listener: () => void) => store.onChange(listener);
	const mutate: Mutate<Data> = (recipe) => store.mutate(recipe);

	function useQuery<Result>(selector: (data: ReadonlyData<Data>) => Result): Result {
		// TODO: Aim for plain useSyncExternalStore hook.
		const result = useSyncExternalStoreWithSelector(subscribe, getSnapshot, getSnapshot, selector, equal);

		useDebugValue(result);

		return result;
	}

	function useMutation(): Mutate<Data> {
		return mutate;
	}

	return { store, useQuery, useMutation };
}
