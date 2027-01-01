import type { Entity } from "@goodstate/entities/entity";

import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";

export interface Projector {
	/** Frozen snapshot for `Store.query`. */
	read(entity: Entity): unknown;
	/** Looks up a snapshot anywhere in the shared cache. */
	identify(value: object): Entity | undefined;
	/** Returns whether a cached snapshot was dropped. */
	invalidate(entity: Entity): boolean;
	track(entity: Entity, trackers: Trackers, parent?: Tracker): unknown;
	defer(entity: Entity, trackers: Trackers): unknown;
}
