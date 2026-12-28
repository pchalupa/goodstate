import type { Entity } from "@goodstate/entities/entity";
import type { Time } from "@goodstate/time";

import type { ReadonlyTracker } from "../projections/tracker/tracker";

/** Draft lookups a reconciler needs while it applies a recipe's result. */
export interface ReconcileContext {
	// TODO: Consider refactoring to ReadonlyTracker that comes from draft
	/** Returns the tracker behind a proxy of the current draft, or `undefined` for any other value. */
	inspect(value: unknown): ReadonlyTracker | undefined;
	/** Captures the entity's draft state before reconcile changes it. */
	fill(entity: Entity): void;
	/** Returns the entity behind a draft proxy or a `Store.query` result. */
	identify(value: object): Entity | undefined;
	/** Returns the draft value of `item`, reading it through `parent` while it's still a deferred entity. */
	resolve(item: unknown, parent: unknown, key: string | number): unknown;
}

/** Write side of the store for one shape, in a tree of reconcilers that mirrors the schema. */
export interface Reconciler {
	/** Builds a new entity from a plain value, using schema defaults for missing values. */
	create(value: unknown, key: string, timestamp?: Time): Entity;
	/** Applies a draft or plain value to an existing entity, changing only what differs. */
	reconcile(entity: Entity, value: unknown, context: ReconcileContext): void;
	/** Adapts a decoded remote entity to the schema before a merge, or returns `undefined` when its kind doesn't fit. */
	conform(remote: Entity): Entity | undefined;
}
