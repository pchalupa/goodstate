import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";
import { Observable, type Unsubscribe } from "@goodstate/observable/observable";
import type { Infer, Schema } from "@goodstate/schema";
import { Time } from "@goodstate/time";

import { createProjector } from "./projections/create-projector";
import { Draft } from "./projections/draft";
import type { MapProjector } from "./projections/map-projector";
import { createReconciler } from "./reconciliation/create-reconciler";
import type { MapReconciler } from "./reconciliation/map-reconciler";

type ReadonlyData<Value> = {
	readonly [Key in keyof Value]: ReadonlyData<Value[Key]>;
};

/**
 * In-memory replica of schema-typed state that applies local edits, merges entries from other replicas and reports
 * what changed.
 *
 * A new store holds only the schema defaults and does no I/O: create one per app and connect a `SyncEngine` to load,
 * save and share its state.
 *
 * @example
 * import { array, enumeration, object, Schema, string } from "@goodstate/schema";
 * import { Store } from "@goodstate/store";
 *
 * const store = new Store(new Schema({ language: enumeration("en", "cs"), tags: array(object({ name: string() })) }));
 *
 * store.mutate((draft) => {
 * 	draft.language = "cs";
 * 	draft.tags.push({ name: "urgent" });
 * });
 *
 * store.query((state) => state.tags.length); // 1
 */
export class Store<StateSchema extends Schema = Schema> {
	/** Schema that defines the store's roots, their types and their defaults. */
	public readonly schema: StateSchema;

	readonly #codec = new Codec();
	readonly #changeObservable = new Observable<[Readonly<Record<string, Encoded>>]>();
	readonly #reconciler: MapReconciler;
	readonly #projector: MapProjector;
	/** Map entity whose fields are the roots. */
	readonly #root: GMap<Record<string, Entity>>;

	constructor(schema: StateSchema) {
		this.schema = schema;
		this.#reconciler = createReconciler(schema);
		this.#projector = createProjector(schema);
		this.#root = this.#reconciler.create(undefined, "state", Time.epoch());
	}

	/**
	 * Runs `selector` once on a frozen snapshot of the current state, without subscribing to later changes.
	 *
	 * Unchanged parts of the snapshot keep their references between calls, so `===` tells whether a part changed.
	 *
	 * @example
	 * const urgent = store.query((state) => state.tags.filter((tag) => tag.name === "urgent"));
	 *
	 * @example
	 * const tags = store.query((state) => state.tags);
	 *
	 * store.mutate((draft) => {
	 * 	draft.language = "cs";
	 * });
	 *
	 * store.query((state) => state.tags) === tags; // true
	 */
	public query<Result>(selector: (state: ReadonlyData<Infer<StateSchema>>) => Result): Result {
		// TODO: Avoid type cast
		// oxlint-disable-next-line typescript/consistent-type-assertions
		const state = this.#projector.read(this.#root) as ReadonlyData<Infer<StateSchema>>;

		return selector(state);
	}

	/**
	 * Applies the edits `recipe` makes to a draft of the state as one change.
	 *
	 * A recipe that throws applies nothing, what it returns is ignored, and its draft is detached once it returns. Array
	 * items are matched by object identity, so a spread copy of an item replaces it with a new item.
	 *
	 * @example
	 * store.mutate((draft) => {
	 * 	draft.tags = draft.tags.filter((tag) => tag.name !== "urgent");
	 * });
	 */
	public mutate(recipe: (draft: Infer<StateSchema>) => void): void {
		const draft = new Draft(this.#root, this.#projector);

		// oxlint-disable-next-line typescript/consistent-type-assertions todo: fix this type casting
		recipe(draft.value as Infer<StateSchema>);

		this.#commit(() =>
			this.#reconciler.reconcile(this.#root, draft.value, {
				inspect: (value) => draft.inspect(value),
				fill: (entity) => draft.fill(entity),
				identify: (value) => draft.identify(value),
				resolve: (item, parent, key) => draft.resolve(item, parent, key),
			}),
		);
	}

	/**
	 * Returns one encoded entry per root property in `data`.
	 *
	 * @example
	 * for (const [name, entry] of Object.entries(store.encode().data)) localStorage.setItem(name, JSON.stringify(entry));
	 */
	public encode(): Encoded<Record<string, Encoded>> {
		return this.#root.encode();
	}

	/**
	 * Merges encoded entries from another replica in one change.
	 *
	 * Every entry is decoded before any is merged, so an entry that throws leaves the store unchanged.
	 *
	 * @param entries Encoded entries keyed by root name. Unknown roots and entries of another kind or key are ignored.
	 * @throws {EncodedEntityMalformedError} When an entry isn't a valid encoded entity.
	 * @throws {EntityKindUnknownError} When an entry holds an entity kind this version can't decode.
	 * @throws {RGAItemsUnplacedError} When an encoded list has items its positions don't order.
	 * @throws {TimestampMalformedError} When a timestamp can't be parsed.
	 *
	 * @example
	 * worker.onmessage = (event) => store.merge(event.data.entries);
	 */
	public merge(entries: Readonly<Record<string, unknown>>): void {
		const remotes = new Map<string, Entity>();

		for (const [name, value] of Object.entries(entries)) {
			if (this.#reconciler.get(name)) remotes.set(name, this.#codec.decode(value));
		}

		this.#commit(() => {
			for (const [name, remote] of remotes) {
				const entity = this.#root.get(name);
				const conformed = this.#reconciler.get(name)?.conform(remote);

				if (entity && conformed && remote.key === entity.key) {
					entity.merge(conformed);
				}
			}
		});
	}

	// TODO: Changes are there only for sse-connector to push only changed root
	/**
	 * Calls `listener` after each `mutate` or `merge` that changes something, with the changed roots as encoded entries.
	 *
	 * Listeners run synchronously inside that call. Every listener runs even when one throws, and the call then rethrows
	 * the first error.
	 *
	 * @example
	 * const unsubscribe = store.onChange((changes) => {
	 * 	socket.send(JSON.stringify(changes));
	 * });
	 */
	public onChange(listener: (changes: Readonly<Record<string, Encoded>>) => void): Unsubscribe {
		return this.#changeObservable.subscribe(listener);
	}

	/** Runs `work` and notifies listeners of the roots it changed, even if it throws, encoding each on first read. */
	#commit(work: () => void): void {
		const changed = new Set<Entity>();

		this.#root.delegate = {
			entityDidChange: (_entity, child) => {
				if (child) changed.add(child);
			},
		};

		try {
			work();
		} finally {
			this.#root.delegate = undefined;

			if (changed.size > 0) {
				const changes: Record<string, Encoded> = {};

				// TODO: Refactor this block to avoid up front loop and turn the changes to array of encoded entities.
				for (const entity of changed) {
					let encoded: Encoded | undefined;

					Object.defineProperty(changes, entity.key, {
						enumerable: true,
						get: () => (encoded ??= this.#codec.encode(entity)),
					});
				}

				this.#changeObservable.notify(changes);
			}
		}
	}
}
