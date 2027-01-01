import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";
import { Observable, type Unsubscribe } from "@goodstate/observable/observable";
import { UniqueQueue } from "@goodstate/queue/unique-queue";
import type { Infer, Schema } from "@goodstate/schema";
import { Time } from "@goodstate/time";

import { EntityDelegate } from "./observation/entity-delegate";
import { createProjector } from "./projections/create-projector";
import { Draft } from "./projections/draft";
import type { MapProjector } from "./projections/map-projector";
import { createReconciler } from "./reconciliation/create-reconciler";
import type { MapReconciler } from "./reconciliation/map-reconciler";

type ReadonlyData<Value> = {
	readonly [Key in keyof Value]: ReadonlyData<Value[Key]>;
};

/**
 * In-memory replica initialized with schema defaults. Connect a `SyncEngine` for persistence or sync.
 *
 * @example
 * import { array, enumeration, object, Schema, string } from "@goodstate/schema";
 * import { Store } from "@goodstate/store";
 *
 * const schema = new Schema({ language: enumeration("en", "cs"), tags: array(object({ name: string() })) });
 * const store = new Store(schema);
 *
 * store.mutate((draft) => {
 * 	draft.tags.push({ name: "urgent" });
 * });
 * store.query((state) => state.tags.length); // 1
 */
export class Store<StateSchema extends Schema = Schema> {
	/** Defines the roots and their defaults. */
	public readonly schema: StateSchema;

	readonly #codec = new Codec();
	readonly #changeObservable = new Observable<[roots: readonly string[]]>();
	readonly #changedRoots = new UniqueQueue<string>();
	readonly #reconciler: MapReconciler;
	readonly #projector: MapProjector;
	readonly #root: GMap<Record<string, Entity>>;

	constructor(schema: StateSchema) {
		this.schema = schema;
		this.#reconciler = createReconciler(schema);
		this.#projector = createProjector(schema);
		this.#root = this.#reconciler.create(undefined, "state", Time.epoch());

		EntityDelegate.attach(this.#root, {
			/** An uncached container has no cached ancestors to invalidate. */
			report: (entity, delegate) => {
				let stale: EntityDelegate | undefined = delegate;

				while (stale && this.#projector.invalidate(stale.entity)) stale = stale.parent;

				this.#changedRoots.add((delegate.field ?? entity).key);
			},
		});
	}

	/**
	 * Reads a frozen snapshot once without subscribing. Unchanged subtrees keep their references.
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
	 * Commits synchronous draft edits as one change.
	 *
	 * Throw to discard edits. The draft detaches on return and the return value is ignored.
	 *
	 * Arrays match objects by identity and primitives by index. Spreading an object creates a new item.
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
	 * Encodes all roots by default, ignoring unknown names.
	 *
	 * @example
	 * Object.keys(store.encode().data); // ["language", "tags"]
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
	 * Merges encoded roots in one change. Decoding failures leave the store unchanged.
	 *
	 * @param entries Encoded entries by root name. Skips unknown roots and decoded entries with mismatched keys or
	 * kinds.
	 * @throws {EncodedEntityMalformedError} For invalid entity data.
	 * @throws {EntityKindUnknownError} For an unregistered entity kind.
	 * @throws {RGAItemsUnplacedError} For a list item without a reachable position.
	 * @throws {TimestampMalformedError} For an invalid timestamp.
	 *
	 * @example
	 * store.merge(otherStore.encode().data);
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
	 * Reports changed root names synchronously during `mutate` or `merge`.
	 *
	 * All listeners run before the first listener error is rethrown. Changes remain applied.
	 *
	 * @example
	 * const unsubscribe = store.onChange((roots) => {
	 * 	socket.send(JSON.stringify(store.encode(roots).data));
	 * });
	 */
	public onChange(listener: (roots: readonly string[]) => void): Unsubscribe {
		return this.#changeObservable.subscribe(listener);
	}

	/** Report even partial changes if reconciliation throws. */
	#commit(work: () => void): void {
		try {
			work();
		} finally {
			const roots = this.#changedRoots.flush();

			if (roots.length > 0) this.#changeObservable.notify(roots);
		}
	}
}
