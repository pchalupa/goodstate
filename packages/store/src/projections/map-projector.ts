import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";

import type { ProjectionCache } from "./projection-cache";
import type { Projector } from "./projector";
import { MapTracker } from "./tracker/map-tracker";
import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";

/** Projector of an object shape, which reads only the declared fields of a `GMap` entity. */
export class MapProjector implements Projector {
	readonly #fields: ReadonlyMap<string, Projector>;
	readonly #cache: ProjectionCache;

	constructor(fields: ReadonlyMap<string, Projector>, cache: ProjectionCache) {
		this.#fields = fields;
		this.#cache = cache;
	}

	public read(entity: Entity): object {
		GMap.assert(entity);

		return this.#cache.ensure(entity, () => {
			const value: Record<string, unknown> = {};

			for (const [name, projector] of this.#fields) {
				const field = entity.get(name);

				if (field) {
					if (name in value) {
						Object.defineProperty(value, name, {
							value: projector.read(field),
							writable: true,
							enumerable: true,
							configurable: true,
						});
					} else {
						value[name] = projector.read(field);
					}
				}
			}

			return value;
		});
	}

	public identify(value: object): Entity | undefined {
		return this.#cache.identify(value);
	}

	public invalidate(entity: Entity): boolean {
		return this.#cache.invalidate(entity);
	}

	public track(entity: Entity, trackers: Trackers, parent?: Tracker): object {
		GMap.assert(entity);

		return trackers.ensure(entity, () => new MapTracker(entity, parent, trackers, this.#fields));
	}

	public defer(entity: Entity, trackers: Trackers): object {
		GMap.assert(entity);

		return trackers.defer(entity, this);
	}
}
