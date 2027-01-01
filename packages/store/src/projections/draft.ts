import { Entity } from "@goodstate/entities/entity";
import { isObject } from "@goodstate/guards/is-object";

import type { Projector } from "./projector";
import { type ReadonlyTracker, Tracker } from "./tracker/tracker";
import { Trackers } from "./tracker/trackers";

/** One lazy state copy per `Store.mutate` call. */
export class Draft {
	public readonly value: unknown;

	readonly #trackers = new Trackers();
	readonly #projector: Projector;

	constructor(entity: Entity, projector: Projector) {
		this.#projector = projector;
		this.value = projector.track(entity, this.#trackers);
	}

	public inspect(value: unknown): ReadonlyTracker | undefined {
		const tracker = Tracker.of(value);

		if (tracker?.trackers === this.#trackers) return tracker;
	}

	public identify(value: object): Entity | undefined {
		return Tracker.of(value)?.entity ?? this.#projector.identify(value);
	}

	public resolve(item: unknown, parent: unknown, key: string | number): unknown {
		if (Entity.is(item) && isObject(parent)) {
			return parent[key];
		}

		return item;
	}

	public fill(entity: Entity): void {
		this.#trackers.fill(entity);
	}
}
