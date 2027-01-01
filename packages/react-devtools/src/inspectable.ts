/**
 * State source for the devtools panel, such as a Goodstate `Store`.
 *
 * @example
 * import { Devtools, type Inspectable } from "@goodstate/react-devtools";
 *
 * function DebugTools({ store }: { store: Inspectable }) {
 * 	return <Devtools store={store} />;
 * }
 */
export interface Inspectable<State = unknown> {
	/** Keep the snapshot reference stable between changes. */
	query<Result>(selector: (state: State) => Result): Result;
	/** Notify after each change and return an unsubscribe function. */
	onChange(listener: () => void): () => void;
}
