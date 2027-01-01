import type { Entity } from "@goodstate/entities/entity";

/** Preserves reference equality for unchanged subtrees across queries. */
export class ProjectionCache {
	readonly #entities = new WeakMap<object, Entity>();
	readonly #projections = new WeakMap<Entity, object>();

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

	public invalidate(entity: Entity): boolean {
		return this.#projections.delete(entity);
	}

	public identify(value: object): Entity | undefined {
		return this.#entities.get(value);
	}
}
