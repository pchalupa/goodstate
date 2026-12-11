import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";
import { Observable, type Unsubscribe } from "@goodstate/observable/observable";
import type { InferStateType, Schema } from "@goodstate/schema";
import type { ObjectSchema } from "@goodstate/schema/object-schema";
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
 * State container
 *
 * @example
 * const store = new Store(object({ language: enumeration("en", "cs"), tags: array(object({ name: string() })) }));
 *
 * store.mutate((state) => {
 * 	state.language = "cs";
 * 	state.tags.push({ name: "urgent" });
 * });
 *
 * store.query((state) => state.tags.length); // 1
 */
export class Store<StateSchema extends ObjectSchema<Record<string, Schema>> = ObjectSchema<Record<string, Schema>>> {
	private codec = new Codec();
	private changes = new Observable<[Readonly<Record<string, Encoded>>]>();
	private reconciler: MapReconciler;
	private projector: MapProjector;
	private root: GMap<Record<string, Entity>>;
	public readonly schema: StateSchema;

	constructor(schema: StateSchema) {
		this.schema = schema;
		this.reconciler = createReconciler(schema);
		this.projector = createProjector(schema);
		this.root = this.reconciler.create(undefined, "state", Time.epoch());
	}

	/**
	 * Runs `selector` on the frozen state. Unchanged parts keep their reference between calls.
	 *
	 * @example
	 * const language = store.query((state) => state.language);
	 * const urgent = store.query((state) => state.tags.filter((tag) => tag.name === "urgent"));
	 */
	public query<Result>(selector: (state: ReadonlyData<InferStateType<StateSchema>>) => Result): Result {
		// TODO: Avoid type cast
		// oxlint-disable-next-line typescript/consistent-type-assertions
		const state = this.projector.read(this.root) as ReadonlyData<InferStateType<StateSchema>>;

		return selector(state);
	}

	/**
	 * Changes the state through a draft.
	 *
	 * @example
	 * store.mutate((state) => {
	 * 	state.tags = state.tags.filter((tag) => tag.name !== "urgent");
	 * });
	 */
	public mutate(recipe: (draft: InferStateType<StateSchema>) => void): void {
		const draft = new Draft(this.root, this.projector);

		// oxlint-disable-next-line typescript/consistent-type-assertions todo: fix this type casting
		recipe(draft.value as InferStateType<StateSchema>);

		this.commit(() =>
			this.reconciler.reconcile(this.root, draft.value, {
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
		return this.root.encode();
	}

	/**
	 * Merges encoded entries from another replica, keyed by root property, in one change. Names that aren't in the
	 * schema and entries whose kind or key doesn't match it are ignored.
	 *
	 * @throws {EncodedEntityMalformedError} When an entry isn't a valid encoded entity. Nothing is merged then.
	 * @throws {TimestampMalformedError} When a timestamp can't be parsed. Nothing is merged then.
	 *
	 * @example
	 * worker.onmessage = (event) => store.merge(event.data.entries);
	 */
	public merge(entries: Readonly<Record<string, unknown>>): void {
		const remotes = new Map<string, Entity>();

		for (const [name, value] of Object.entries(entries)) {
			if (this.reconciler.get(name)) remotes.set(name, this.codec.decode(value));
		}

		this.commit(() => {
			for (const [name, remote] of remotes) {
				const entity = this.root.get(name);
				const conformed = this.reconciler.get(name)?.conform(remote);

				if (entity && conformed && remote.key === entity.key) {
					entity.merge(conformed);
				}
			}
		});
	}

	// TODO: Changes are there only for sse-connector to push only changed root
	/**
	 * Calls `listener` after each change with the changed root properties as encoded entries.
	 *
	 * @example
	 * const unsubscribe = store.onChange((changes) => {
	 * 	socket.send(JSON.stringify(changes));
	 * });
	 */
	public onChange(listener: (changes: Readonly<Record<string, Encoded>>) => void): Unsubscribe {
		return this.changes.subscribe(listener);
	}

	private commit(work: () => void): void {
		const changed = new Set<Entity>();

		this.root.delegate = {
			entityDidChange: (_entity, child) => {
				if (child) changed.add(child);
			},
		};

		try {
			work();
		} finally {
			this.root.delegate = undefined;

			if (changed.size > 0) {
				const changes: Record<string, Encoded> = {};

				// TODO: Refactor this block to avoid up front loop and turn the changes to array of encoded entities.
				for (const entity of changed) {
					let encoded: Encoded | undefined;

					Object.defineProperty(changes, entity.key, {
						enumerable: true,
						get: () => (encoded ??= this.codec.encode(entity)),
					});
				}

				this.changes.notify(changes);
			}
		}
	}
}
