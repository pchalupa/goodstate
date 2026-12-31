import type { Entity } from "@goodstate/entities/entity";
import type { Readable } from "@goodstate/schema";

/** Frozen projection of an entity, as `schema` read it. */
interface Projection<Value> {
	readonly schema: Readable<Value>;
	readonly value: Value;
}

/** Frozen `Store.query` projections, kept per container so unchanged subtrees keep their reference. */
export class ProjectionCache {
	readonly #entities = new WeakMap<object, Entity>();
	readonly #projections = new WeakMap<Entity, Projection<unknown>>();

	/** Returns the projection kept for `entity`, when `schema` read it. */
	public get<Value>(entity: Entity, schema: Readable<Value>): Value | undefined {
		const projection = this.#projections.get(entity);

		if (projection && isReadBy(projection, schema)) return projection.value;
	}

	/** Freezes and keeps the projection `schema` read from `entity`. */
	public set<Value extends object>(entity: Entity, schema: Readable<Value>, value: Value): void {
		const projection: Projection<Value> = { schema, value };

		Object.freeze(value);
		this.#entities.set(value, entity);
		this.#projections.set(entity, projection);
	}

	/** Drops the projection kept for `entity`, and tells whether there was one. */
	public invalidate(entity: Entity): boolean {
		return this.#projections.delete(entity);
	}

	/** Returns the entity a projection was read from. */
	public identify(value: object): Entity | undefined {
		return this.#entities.get(value);
	}
}

/** Returns whether `schema` itself read the projection, which makes its value one that `schema` describes. */
function isReadBy<Value>(projection: Projection<unknown>, schema: Readable<Value>): projection is Projection<Value> {
	return projection.schema === schema;
}
