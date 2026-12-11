import { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";

import type { Projector } from "../projector";
import { Tracker } from "./tracker";
import type { Trackers } from "./trackers";

/** Tracks a map in a draft, showing only the declared fields */
export class MapTracker extends Tracker<GMap<Record<string, Entity>>, Record<string, unknown>> {
	private fields: ReadonlyMap<string, Projector>;

	constructor(
		entity: GMap<Record<string, Entity>>,
		parent: Tracker | undefined,
		trackers: Trackers,
		fields: ReadonlyMap<string, Projector>,
	) {
		super(entity, {}, parent, trackers);
		this.fields = fields;
	}

	protected seed(): void {
		for (const [name, projector] of this.fields) {
			const field = this.entity.get(name);

			if (field) {
				Object.defineProperty(this.target, name, {
					value: projector.defer(field, this.trackers),
					writable: true,
					enumerable: true,
					configurable: true,
				});
			}
		}
	}

	protected child(key: string | symbol): Projector | undefined {
		if (typeof key === "string") return this.fields.get(key);
	}

	protected deferred(_key: string | symbol, value: unknown): value is Entity {
		return Entity.is(value);
	}
}
