import { VersionedCache } from "@goodstate/cache/versioned-cache";
import type { Entity } from "@goodstate/entities/entity";

/**
 * Frozen projections of the entity tree for `Store.query`, cached per entity by `revision`, so unchanged subtrees
 * keep their reference. One cache is shared by the projectors of one tree.
 */
export class ProjectionCache {
	private entities = new WeakMap<object, Entity>();
	private projections = new VersionedCache<Entity, object>();

	/** Returns the cached projection of `entity`, or freezes and caches the one `build` returns */
	public ensure(entity: Entity, build: () => object): object {
		return this.projections.ensure(entity, entity.revision, () => {
			const value = build();

			Object.freeze(value);
			this.entities.set(value, entity);

			return value;
		});
	}

	/** Returns the entity a projection was built from */
	public identify(value: object): Entity | undefined {
		return this.entities.get(value);
	}
}
