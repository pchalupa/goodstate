import type { Entity } from "@goodstate/entities/entity";
import type { GMap } from "@goodstate/entities/kinds/g-map";
import type { Reader, ShapesOf } from "@goodstate/schema/shape";

import { type Tracked, Tracker } from "./tracker";

/** Tracker of an object in a draft, which reads each declared field when the recipe first does. */
export class MapTracker<State extends object> extends Tracker<State> {
	public override readonly entity: GMap<Record<string, Entity>>;

	readonly #properties: ShapesOf<State>;
	/** Fields the recipe read or replaced, while `target` still holds the default of the others. */
	readonly #settled = new Set<PropertyKey>();

	constructor(
		entity: GMap<Record<string, Entity>>,
		properties: ShapesOf<State>,
		defaults: State,
		drafts: Reader<Tracked>,
		parent: Tracker | undefined,
	) {
		super({ ...defaults }, drafts, parent);
		this.entity = entity;
		this.#properties = properties;
	}

	/** Reads every field. The objects and lists in it get trackers of their own, still unread. */
	public fill(): void {
		for (const name in this.#properties) {
			if (!this.#settled.has(name)) this.#read(name);
		}
	}

	public unread(key: string | number): Entity | undefined {
		if (!this.#settled.has(key)) return this.entity.get(String(key));
	}

	protected settle(key: string | symbol): unknown {
		if (!this.#settled.has(key) && isKeyOf(this.#properties, key)) this.#read(key);

		return Reflect.get(this.target, key, this.proxy);
	}

	protected prepare(key: string | symbol): void {
		this.#settled.add(key);
	}

	/** Puts the draft value of the field `name` into `target`. */
	#read<Name extends keyof State>(name: Name): void {
		const shape = this.#properties[name];
		const field = this.entity.get(String(name));

		this.#settled.add(name);

		if (field) {
			this.target[name] = this.track(field, shape);
		} else {
			this.target[name] = shape.createDefault();
		}
	}
}

function isKeyOf<Value extends object>(value: Value, key: PropertyKey): key is keyof Value {
	return Object.hasOwn(value, key);
}
