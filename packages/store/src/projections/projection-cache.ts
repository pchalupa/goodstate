import { VersionedCache } from "@goodstate/cache/versioned-cache";
import type { Entity } from "@goodstate/entities/entity";

/** Frozen `Store.query` projections cached per entity `revision`, so unchanged subtrees keep their reference. */
export class ProjectionCache {
	readonly #entities = new WeakMap<object, Entity>();
	readonly #projections = new VersionedCache<Entity, object>();

	/** Returns the cached projection of `entity`, or freezes and caches the one `build` returns. */
	public ensure(entity: Entity, build: () => object): object {
		return this.#projections.ensure(entity, entity.revision, () => {
			const value = build();

			Object.freeze(value);
			this.#entities.set(value, entity);

			return value;
		});
	}

	/** Returns the entity a projection was built from. */
	public identify(value: object): Entity | undefined {
		return this.#entities.get(value);
	}
}
