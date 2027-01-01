import type { Entity } from "@goodstate/entities/entity";

import type { Projector } from "../projector";
import type { Tracker } from "./tracker";

export class Trackers {
	readonly #entries = new Map<Entity, Tracker>();
	readonly #deferred = new WeakMap<Entity, Projector>();

	public get(entity: Entity): Tracker | undefined {
		return this.#entries.get(entity);
	}

	public ensure(entity: Entity, create: () => Tracker): object {
		const existing = this.#entries.get(entity);

		if (existing) return existing.proxy;

		const tracker = create();

		this.#entries.set(entity, tracker);

		return tracker.proxy;
	}

	/** Reuse a live proxy or remember how to create it if reconciliation needs it later. */
	public defer(entity: Entity, projector: Projector): object {
		const existing = this.#entries.get(entity);

		if (existing) return existing.proxy;

		this.#deferred.set(entity, projector);

		return entity;
	}

	public fill(entity: Entity): void {
		if (!this.#entries.has(entity)) this.#deferred.get(entity)?.track(entity, this);

		this.#entries.get(entity)?.fill();
	}
}
