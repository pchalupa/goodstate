import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { isObject } from "@goodstate/guards/is-object";
import { Time } from "@goodstate/time";

import type { ReconcileContext, Reconciler } from "./reconciler";

/** Reconciler of an object shape, which writes its declared fields into a `GMap` entity. */
export class MapReconciler implements Reconciler {
	readonly #fields: ReadonlyMap<string, Reconciler>;

	constructor(fields: ReadonlyMap<string, Reconciler>) {
		this.#fields = fields;
	}

	public create(value: unknown, key: string, timestamp?: Time): GMap<Record<string, Entity>> {
		const source = isObject(value) ? value : {};
		const fields: Record<string, Entity> = {};

		for (const [name, field] of this.#fields) {
			fields[name] = field.create(source[name], name, timestamp);
		}

		return new GMap(fields, key);
	}

	public reconcile(entity: Entity, value: unknown, context: ReconcileContext): void {
		const tracker = context.inspect(value);

		if (tracker?.entity === entity && !tracker.dirty) return;

		const target = tracker?.entity === entity ? tracker.target : value;

		if (GMap.is(entity) && isObject(target)) {
			context.fill(entity);

			for (const [name, reconciler] of this.#fields) {
				const field = entity.get(name);
				const item = target[name];

				if (field && field !== item) {
					reconciler.reconcile(field, context.resolve(item, value, name), context);
				}
			}
		}
	}

	/** Conforms declared fields to the schema and keeps undeclared fields unchanged. */
	public conform(remote: Entity): Entity | undefined {
		if (GMap.is(remote)) {
			const derived = remote.derive((field, name) => {
				const reconciler = this.#fields.get(name);

				if (!reconciler) return field;

				return reconciler.conform(field);
			});
			const fields: Record<string, Entity> = {};

			for (const [name, reconciler] of this.#fields) {
				fields[name] = derived.get(name) ?? reconciler.create(undefined, name, Time.epoch());
			}

			for (const name in derived.current) {
				if (!this.#fields.has(name)) {
					Object.defineProperty(fields, name, {
						value: derived.current[name],
						enumerable: true,
						writable: true,
						configurable: true,
					});
				}
			}

			return new GMap(fields, remote.key);
		}
	}

	/** Returns the reconciler of the declared field `name`, or `undefined` when the schema doesn't declare it. */
	public get(name: string): Reconciler | undefined {
		return this.#fields.get(name);
	}
}
