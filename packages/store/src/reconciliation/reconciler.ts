import type { Entity } from "@goodstate/entities/entity";
import type { Time } from "@goodstate/time";

import type { ReadonlyTracker } from "../projections/tracker/tracker";

export interface ReconcileContext {
	// TODO: Consider refactoring to ReadonlyTracker that comes from draft
	/** Only recognizes proxies from the current draft. */
	inspect(value: unknown): ReadonlyTracker | undefined;
	/** Captures the draft before reconciliation changes the entity. */
	fill(entity: Entity): void;
	/** Accepts both draft proxies and query snapshots. */
	identify(value: object): Entity | undefined;
	/** Reads deferred items through the parent proxy. */
	resolve(item: unknown, parent: unknown, key: string | number): unknown;
}

export interface Reconciler {
	/** Fills missing values from schema defaults. */
	create(value: unknown, key: string, timestamp?: Time): Entity;
	reconcile(entity: Entity, value: unknown, context: ReconcileContext): void;
	/** Returns `undefined` for incompatible entity kinds. */
	conform(remote: Entity): Entity | undefined;
}
