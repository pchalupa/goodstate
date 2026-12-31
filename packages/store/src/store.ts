import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";
import { Observable, type Unsubscribe } from "@goodstate/observable/observable";
import { UniqueQueue } from "@goodstate/queue/unique-queue";
import type { Infer, Readable, Schema } from "@goodstate/schema";
import { Time } from "@goodstate/time";

import { EntityDelegate } from "./observation/entity-delegate";
import { Draft } from "./projections/draft";
import { Projector } from "./projections/projector";
import { createReconciler } from "./reconciliation/create-reconciler";
import type { MapReconciler } from "./reconciliation/map-reconciler";

type ReadonlyData<Value> = [Value] extends [string | number | boolean]
	? Value
	: { readonly [Key in keyof Value]: ReadonlyData<Value[Key]> };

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

	/** Same object as `schema`, typed by the state it describes. */
	readonly #schema: Readable<Infer<StateSchema>>;
	readonly #codec = new Codec();
	readonly #changeObservable = new Observable<[roots: readonly string[]]>();
	readonly #changedRoots = new UniqueQueue<string>();
	readonly #reconciler: MapReconciler;
	readonly #projector = new Projector();
	/** Map entity whose fields are the roots. */
	readonly #root: GMap<Record<string, Entity>>;

	constructor(schema: StateSchema & Readable<Infer<StateSchema>>) {
		this.schema = schema;
		this.#schema = schema;
		this.#reconciler = createReconciler(schema);
		this.#root = this.#reconciler.create(undefined, "state", Time.epoch());

		EntityDelegate.attach(this.#root, {
			/** Drops the projections a change of `entity` made stale and queues the top-level field it happened under. */
			report: (entity, delegate) => {
				let stale: EntityDelegate | undefined = delegate;

				while (stale && this.#projector.invalidate(stale.entity)) stale = stale.parent;

				this.#changedRoots.add((delegate.field ?? entity).key);
			},
		});
	}

	/**
	 * Runs `selector` once on a frozen snapshot of the current state, without subscribing to later changes.
	 *
	 * Unchanged parts of the snapshot keep their references between calls, so `===` tells whether a part changed. The
	 * snapshot always has the inferred type: a stored scalar of another type, which a replica on another schema can send,
	 * shows as the default.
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
		return selector(asReadonly(this.#schema.read(this.#root, this.#projector)));
	}

	/**
	 * Applies the edits `recipe` makes to a draft of the state as one change.
	 *
	 * A recipe that throws applies nothing, what it returns is ignored, and its draft is detached once it returns. Array
	 * items are matched by object identity, so a spread copy of an item replaces it with a new item. A field keeps its
	 * value when the recipe assigns one that doesn't fit the schema, such as `NaN` to a number. An array item that doesn't
	 * fit becomes the default.
	 *
	 * @example
	 * store.mutate((draft) => {
	 * 	draft.tags = draft.tags.filter((tag) => tag.name !== "urgent");
	 * });
	 */
	public mutate(recipe: (draft: Infer<StateSchema>) => void): void {
		const draft = new Draft(this.#root, this.#schema, this.#projector);

		recipe(draft.value);

		this.#commit(() =>
			this.#reconciler.reconcile(this.#root, draft.value, {
				inspect: (value) => draft.inspect(value),
				fill: (entity) => draft.fill(entity),
				capture: (list, row) => draft.capture(list, row),
				identify: (value) => draft.identify(value),
			}),
		);
	}

	/**
	 * Returns one encoded entry per root property in `data`.
	 *
	 * @param roots Names of the roots to encode, every root by default. Unknown names are ignored.
	 *
	 * @example
	 * for (const [name, entry] of Object.entries(store.encode().data)) localStorage.setItem(name, JSON.stringify(entry));
	 *
	 * @example
	 * Object.keys(store.encode(["tags"]).data); // ["tags"]
	 */
	public encode(roots: readonly string[] = Object.keys(this.schema.properties)): Encoded<Record<string, Encoded>> {
		const data: Record<string, Encoded> = {};

		for (const name of roots) {
			const root = this.#root.get(name);

			if (root) data[name] = root.encode();
		}

		return { key: this.#root.key, data, metadata: { kind: this.#root.kind } };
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

	/**
	 * Calls `listener` after each `mutate` or `merge` that changes something, with the names of the changed roots.
	 *
	 * Listeners run synchronously inside that call. Every listener runs even when one throws, and the call then rethrows
	 * the first error.
	 *
	 * @example
	 * const unsubscribe = store.onChange((roots) => {
	 * 	socket.send(JSON.stringify(store.encode(roots).data));
	 * });
	 */
	public onChange(listener: (roots: readonly string[]) => void): Unsubscribe {
		return this.#changeObservable.subscribe(listener);
	}

	/** Runs `work` and notifies listeners of the roots it changed, even if it throws. */
	#commit(work: () => void): void {
		try {
			work();
		} finally {
			const roots = this.#changedRoots.flush();

			if (roots.length > 0) this.#changeObservable.notify(roots);
		}
	}
}

/** Returns a frozen value under its readonly type. */
function asReadonly<Value>(value: Value): ReadonlyData<Value> {
	return value;
}
