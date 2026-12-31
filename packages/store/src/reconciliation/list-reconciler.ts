import type { Entity } from "@goodstate/entities/entity";
import { RGA } from "@goodstate/entities/kinds/rga";
import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { ID } from "@goodstate/id";
import type { Time } from "@goodstate/time";

import type { ReadonlyTracker } from "../projections/tracker/tracker";
import type { ReconcileContext, Reconciler } from "./reconciler";
import { RegisterReconciler } from "./register-reconciler";

/** Reconciler of an array shape, which writes its items into an `RGA` entity. */
export class ListReconciler implements Reconciler {
	readonly #items: Reconciler;

	constructor(items: Reconciler) {
		this.#items = items;
	}

	public create(value: unknown, key: string, timestamp?: Time): RGA<Entity> {
		if (isArray(value)) {
			const items: Entity[] = [];

			for (const item of value) {
				items.push(this.#items.create(item, ID.create(), timestamp));
			}

			return new RGA(items, key);
		}

		return new RGA([], key);
	}

	/** Reconciles list rows and their changed items. */
	public reconcile(entity: Entity, value: unknown, context: ReconcileContext): void {
		const tracker = context.inspect(value);

		if (tracker?.entity === entity) {
			if (tracker.written) {
				this.#assign(entity, tracker.target, context, tracker);
			} else {
				for (const item of tracker.changed) this.#items.reconcile(item.entity, item.proxy, context);
			}
		} else {
			context.fill(entity);
			this.#assign(entity, value, context);
		}
	}

	/** Drops items whose kind doesn't fit the item schema. */
	public conform(remote: Entity): Entity | undefined {
		if (RGA.is(remote)) return remote.derive((item) => this.#items.conform(item));
	}

	/** Makes the list hold the items in `value`, except unread ones. A scalar that doesn't fit becomes the default. */
	#assign(entity: Entity, value: unknown, context: ReconcileContext, tracker?: ReadonlyTracker): void {
		if (RGA.is(entity) && isArray(value)) {
			const matches = this.#match(entity, value, context, tracker);
			const rows: Entity[] = [];

			for (let index = 0; index < matches.length; index++) {
				const match = matches[index];

				if (match) {
					rows.push(match);
				} else {
					let item = value[index];

					if (tracker?.unread(index)) item = Reflect.get(tracker.proxy, index);

					rows.push(this.#items.create(item, ID.create()));
				}
			}

			if (rows.length !== entity.current.length || rows.some((row, index) => row !== entity.current[index])) {
				entity.current = rows;
			}

			for (let index = 0; index < matches.length; index++) {
				const match = matches[index];

				if (match && !tracker?.unread(index)) {
					let item = value[index];

					if (this.#items instanceof RegisterReconciler) item = this.#items.fit(item);

					this.#items.reconcile(match, item, context);
				}
			}
		}
	}

	/** Pairs each value with the row it keeps: objects by identity, primitives by index. */
	#match(
		list: RGA<Entity>,
		value: readonly unknown[],
		context: ReconcileContext,
		tracker: ReadonlyTracker | undefined,
	): Array<Entity | undefined> {
		const matches: Array<Entity | undefined> = [];

		for (let index = 0; index < value.length; index++) {
			const item = value[index];

			if (isObject(item)) {
				const drafted = tracker?.unread(index) ?? context.inspect(item)?.entity;
				const row = drafted ?? context.identify(item);

				if (row && list.get(row.key) === row) {
					if (!drafted) context.capture(list, row);

					matches.push(row);
				} else {
					matches.push(undefined);
				}
			} else {
				matches.push(list.current[index]);
			}
		}

		return matches;
	}
}
