import type { Entity } from "@goodstate/entities/entity";
import { RGA } from "@goodstate/entities/kinds/rga";

import type { ProjectionCache } from "./projection-cache";
import type { Projector } from "./projector";
import { ListTracker } from "./tracker/list-tracker";
import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";

/** Projector of an array shape, which reads the items of an `RGA` entity. */
export class ListProjector implements Projector {
	readonly #item: Projector;
	readonly #cache: ProjectionCache;

	constructor(item: Projector, cache: ProjectionCache) {
		this.#item = item;
		this.#cache = cache;
	}

	public read(entity: Entity): object {
		RGA.assert(entity);

		return this.#cache.ensure(entity, () => entity.current.map((row) => this.#item.read(row)));
	}

	public identify(value: object): Entity | undefined {
		return this.#cache.identify(value);
	}

	public invalidate(entity: Entity): boolean {
		return this.#cache.invalidate(entity);
	}

	public track(entity: Entity, trackers: Trackers, parent?: Tracker): object {
		RGA.assert(entity);

		return trackers.ensure(entity, () => new ListTracker(entity, parent, trackers, this.#item));
	}

	public defer(entity: Entity, trackers: Trackers): object {
		RGA.assert(entity);

		return trackers.defer(entity, this);
	}
}
