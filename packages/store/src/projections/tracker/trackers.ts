import type { Entity } from "@goodstate/entities/entity";

import type { Projector } from "../projector";
import type { Tracker } from "./tracker";

/** Trackers of one draft, by entity. */
export class Trackers {
	readonly #entries = new Map<Entity, Tracker>();
	readonly #deferred = new WeakMap<Entity, Projector>();

	public get(entity: Entity): Tracker | undefined {
		return this.#entries.get(entity);
	}

	/** Returns the proxy of the entity's tracker, registering the one `create` returns when there's none. */
	public ensure(entity: Entity, create: () => Tracker): object {
		const existing = this.#entries.get(entity);

		if (existing) return existing.proxy;

		const tracker = create();

		this.#entries.set(entity, tracker);

		return tracker.proxy;
	}

	/** Returns the proxy of the entity's tracker, or the entity itself, remembering `projector` to track it later. */
	public defer(entity: Entity, projector: Projector): object {
		const existing = this.#entries.get(entity);

		if (existing) return existing.proxy;

		this.#deferred.set(entity, projector);

		return entity;
	}

	/** Fills the entity's tracker, creating it through its deferred projector when there's none. */
	public fill(entity: Entity): void {
		if (!this.#entries.has(entity)) this.#deferred.get(entity)?.track(entity, this);

		this.#entries.get(entity)?.fill();
	}
}
