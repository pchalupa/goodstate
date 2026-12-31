import type { Entity } from "@goodstate/entities/entity";
import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";

import type { ProjectionCache } from "./projection-cache";
import type { Projector } from "./projector";

/** Projector of a scalar shape, which reads the value of an `LWWRegister` entity. */
export class RegisterProjector implements Projector {
	readonly #cache: ProjectionCache;

	constructor(cache: ProjectionCache) {
		this.#cache = cache;
	}

	public read(entity: Entity): unknown {
		return entity.current;
	}

	public identify(value: object): Entity | undefined {
		return this.#cache.identify(value);
	}

	public invalidate(entity: Entity): boolean {
		return this.#cache.invalidate(entity);
	}

	public track(entity: Entity): unknown {
		const value = entity.current;

		if (isArray(value)) return [...value];

		if (isObject(value)) return { ...value };

		return value;
	}

	public defer(entity: Entity): unknown {
		return this.track(entity);
	}
}
