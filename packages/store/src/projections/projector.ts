import type { Entity } from "@goodstate/entities/entity";

import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";

/** Read side of the store for one shape, in a tree of projectors that mirrors the schema and shares one cache. */
export interface Projector {
	/** Returns the frozen value of `entity` for `Store.query`. */
	read(entity: Entity): unknown;
	/** Returns the entity behind a value `read` returned anywhere in this tree. */
	identify(value: object): Entity | undefined;
	/** Drops the value `read` kept for `entity` anywhere in this tree, and tells whether there was one. */
	invalidate(entity: Entity): boolean;
	/** Returns the draft value of `entity` for `Store.mutate`. */
	track(entity: Entity, trackers: Trackers, parent?: Tracker): unknown;
	/** Returns the value a parent tracker stores for `entity` until something reads it. */
	defer(entity: Entity, trackers: Trackers): unknown;
}
