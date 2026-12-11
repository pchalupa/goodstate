import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";

import type { Projector } from "./projector";
import { MapTracker } from "./tracker/map-tracker";
import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";
import type { View } from "./view";

/** Projects object schemas from `GMap` entities, showing only the declared fields */
export class MapProjector implements Projector {
	private fields: ReadonlyMap<string, Projector>;

	constructor(fields: ReadonlyMap<string, Projector>) {
		this.fields = fields;
	}

	public read(entity: Entity, view: View): unknown {
		GMap.assert(entity);

		return view.ensure(entity, () => {
			const value: Record<string, unknown> = {};

			for (const [name, projector] of this.fields) {
				const field = entity.get(name);

				if (field) {
					Object.defineProperty(value, name, {
						value: projector.read(field, view),
						writable: true,
						enumerable: true,
						configurable: true,
					});
				}
			}

			return value;
		});
	}

	public track(entity: Entity, trackers: Trackers, parent?: Tracker): unknown {
		GMap.assert(entity);

		return trackers.ensure(entity, () => new MapTracker(entity, parent, trackers, this.fields));
	}

	public defer(entity: Entity, trackers: Trackers): unknown {
		GMap.assert(entity);

		return trackers.defer(entity, this);
	}
}
