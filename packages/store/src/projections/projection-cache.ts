import type { Entity } from "@goodstate/entities/entity";

/** Frozen `Store.query` projections, kept per container so unchanged subtrees keep their reference. */
export class ProjectionCache {
	readonly #entities = new WeakMap<object, Entity>();
	readonly #projections = new WeakMap<Entity, object>();

	/** Returns the projection kept for `entity`, or freezes and keeps the one `build` returns. */
	public ensure(entity: Entity, build: () => object): object {
		let value = this.#projections.get(entity);

		if (value === undefined) {
			value = build();

			Object.freeze(value);
			this.#entities.set(value, entity);
			this.#projections.set(entity, value);
		}

		return value;
	}

	/** Drops the projection kept for `entity`, and tells whether there was one. */
	public invalidate(entity: Entity): boolean {
		return this.#projections.delete(entity);
	}

	/** Returns the entity a projection was built from. */
	public identify(value: object): Entity | undefined {
		return this.#entities.get(value);
	}
}
