import { Entity } from "@goodstate/entities/entity";
import { RGA } from "@goodstate/entities/kinds/rga";
import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { ID } from "@goodstate/id";
import type { Time } from "@goodstate/time";

import type { ReconcileContext, Reconciler } from "./reconciler";

/** Reconciler of an array shape, which writes its items into an `RGA` entity. */
export class ListReconciler implements Reconciler {
	private items: Reconciler;

	constructor(items: Reconciler) {
		this.items = items;
	}

	public create(value: unknown, key: string, timestamp?: Time): RGA<Entity> {
		if (isArray(value)) {
			const items: Entity[] = [];

			for (const item of value) {
				items.push(this.items.create(item, ID.create(), timestamp));
			}

			return new RGA(items, key);
		}

		return new RGA([], key);
	}

	/** Reconciles list rows and their changed items. */
	public reconcile(entity: Entity, value: unknown, context: ReconcileContext): void {
		const tracker = context.inspect(value);
		const drafted = tracker?.entity === entity;

		if (drafted && !tracker.written) {
			for (const item of tracker.changed) {
				this.items.reconcile(item.entity, item.proxy, context);
			}
		} else {
			const target = drafted ? tracker.target : value;

			if (RGA.is(entity) && isArray(target)) {
				context.fill(entity);

				const matches = this.match(entity, target, context);
				const rows: Entity[] = [];

				for (let index = 0; index < matches.length; index++) {
					const match = matches[index];

					if (match) {
						rows.push(match);
					} else {
						rows.push(this.items.create(context.resolve(target[index], value, index), ID.create()));
					}
				}

				if (rows.length !== entity.current.length || rows.some((row, index) => row !== entity.current[index])) {
					entity.current = rows;
				}

				for (let index = 0; index < matches.length; index++) {
					const match = matches[index];
					const item = target[index];

					if (match && match !== item) this.items.reconcile(match, item, context);
				}
			}
		}
	}

	/** Drops items whose kind doesn't fit the item schema. */
	public conform(remote: Entity): Entity | undefined {
		if (RGA.is(remote)) return remote.derive((item) => this.items.conform(item));
	}

	/** Pairs each value with the row it keeps: objects by identity, primitives by index. */
	private match(list: RGA<Entity>, value: readonly unknown[], context: ReconcileContext): Array<Entity | undefined> {
		const matches: Array<Entity | undefined> = [];

		for (let index = 0; index < value.length; index++) {
			const item = value[index];

			if (isObject(item)) {
				matches.push(this.find(list, item, context));
			} else {
				matches.push(list.current[index]);
			}
		}

		return matches;
	}

	/** Returns the row of `list` that `item` stands for, or `undefined` for a new object or a removed row. */
	private find(list: RGA<Entity>, item: object, context: ReconcileContext): Entity | undefined {
		const previous = context.identify(item) ?? (Entity.is(item) ? item : undefined);

		return previous !== undefined && list.get(previous.key) === previous ? previous : undefined;
	}
}
