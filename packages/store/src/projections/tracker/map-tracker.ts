import { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { Projector } from "../projector";
import { Tracker } from "./tracker";
import type { Trackers } from "./trackers";

/** Tracker of a map in a draft, which shows only the declared fields. */
export class MapTracker extends Tracker<GMap<Record<string, Entity>>, Record<string, unknown>> {
	readonly #fields: ReadonlyMap<string, Projector>;
	/** Primitive fields read before the tracker filled, kept so a later fill shows the same values. */
	#reads?: Map<string, unknown>;

	constructor(
		entity: GMap<Record<string, Entity>>,
		parent: Tracker | undefined,
		trackers: Trackers,
		fields: ReadonlyMap<string, Projector>,
	) {
		super(entity, {}, parent, trackers);
		this.#fields = fields;
	}

	public override get(target: object, key: string | symbol): unknown {
		if (!this.filled && isString(key) && this.#fields.has(key)) {
			if (this.#reads?.has(key)) return this.#reads.get(key);

			const field = this.entity.get(key);

			if (LWWRegister.is(field) && !isObject(field.current)) {
				this.#reads ??= new Map();
				this.#reads.set(key, field.current);

				return field.current;
			}
		}

		return super.get(target, key);
	}

	protected seed(): void {
		for (const [name, projector] of this.#fields) {
			const field = this.entity.get(name);

			if (field) {
				let value: unknown;

				if (this.#reads?.has(name)) {
					value = this.#reads.get(name);
				} else {
					value = projector.defer(field, this.trackers);
				}

				if (name in this.target) {
					Object.defineProperty(this.target, name, { value, writable: true, enumerable: true, configurable: true });
				} else {
					this.target[name] = value;
				}
			}
		}
	}

	protected child(key: string | symbol): Projector | undefined {
		if (typeof key === "string") return this.#fields.get(key);
	}

	protected deferred(_key: string | symbol, value: unknown): value is Entity {
		return Entity.is(value);
	}
}
