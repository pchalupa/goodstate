import type { Entity } from "@goodstate/entities/entity";

import type { Tracker } from "./tracker/tracker";
import type { Trackers } from "./tracker/trackers";

/** Read side of the store for one schema node. Projectors form a tree that mirrors the schema and shares one cache. */
export interface Projector {
	/** Frozen value of `entity` for `Store.query` */
	read(entity: Entity): unknown;
	/** Entity behind a value `read` returned anywhere in this tree */
	identify(value: object): Entity | undefined;
	/** Draft value of `entity` for `Store.mutate` */
	track(entity: Entity, trackers: Trackers, parent?: Tracker): unknown;
	/** Value a parent tracker stores for `entity` before anything reads it */
	defer(entity: Entity, trackers: Trackers): unknown;
}
