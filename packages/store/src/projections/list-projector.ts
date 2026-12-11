import type { Entity } from "@goodstate/entities/entity";
import { RGA } from "@goodstate/entities/kinds/rga";

import type { Projector } from "./projector";
import { ListTracker } from "./tracker/list-tracker";
import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";
import type { View } from "./view";

/** Projects array schemas from `RGA` entities */
export class ListProjector implements Projector {
	private item: Projector;

	constructor(item: Projector) {
		this.item = item;
	}

	public read(entity: Entity, view: View): unknown {
		RGA.assert(entity);

		return view.ensure(entity, () => entity.current.map((row) => this.item.read(row, view)));
	}

	public track(entity: Entity, trackers: Trackers, parent?: Tracker): unknown {
		RGA.assert(entity);

		return trackers.ensure(entity, () => new ListTracker(entity, parent, trackers, this.item));
	}

	public defer(entity: Entity, trackers: Trackers): unknown {
		RGA.assert(entity);

		return trackers.defer(entity, this);
	}
}
