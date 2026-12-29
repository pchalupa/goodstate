import { Entity } from "@goodstate/entities/entity";
import { isObject } from "@goodstate/guards/is-object";

import type { Projector } from "./projector";
import { type ReadonlyTracker, Tracker } from "./tracker/tracker";
import { Trackers } from "./tracker/trackers";

/** Lazy, proxy-based copy of the state that one `Store.mutate` recipe edits. */
export class Draft {
	/** Proxy of the root entity that the recipe edits. */
	public readonly value: unknown;

	readonly #trackers = new Trackers();
	readonly #projector: Projector;

	constructor(entity: Entity, projector: Projector) {
		this.#projector = projector;
		this.value = projector.track(entity, this.#trackers);
	}

	/** Returns the tracker behind a proxy of this draft, or `undefined` for any other value. */
	public inspect(value: unknown): ReadonlyTracker | undefined {
		const tracker = Tracker.of(value);

		if (tracker?.trackers === this.#trackers) return tracker;
	}

	/** Maps draft proxies and `Store.query` results back to their entities. */
	public identify(value: object): Entity | undefined {
		return Tracker.of(value)?.entity ?? this.#projector.identify(value);
	}

	/** Returns the draft value of `item`, reading it through `parent` while it's still a deferred entity. */
	public resolve(item: unknown, parent: unknown, key: string | number): unknown {
		if (Entity.is(item) && isObject(parent)) {
			return parent[key];
		}

		return item;
	}

	/** Captures the entity's draft state before reconcile changes it. */
	public fill(entity: Entity): void {
		this.#trackers.fill(entity);
	}
}
