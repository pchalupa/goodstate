/**
 * Source of the state the devtools panel shows, such as a `Store` from `@goodstate/store`.
 *
 * @example
 * import { Devtools, type Inspectable } from "@goodstate/react-devtools";
 *
 * function DebugTools({ store }: { store: Inspectable }) {
 * 	return <Devtools store={store} />;
 * }
 */
export interface Inspectable<State = unknown> {
	/** Runs `selector` on the current state, which must stay the same object until the next change. */
	query<Result>(selector: (state: State) => Result): Result;
	/** Calls `listener` after each state change and returns the function that stops it. */
	onChange(listener: () => void): () => void;
}
