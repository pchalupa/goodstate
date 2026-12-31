import type { Entity } from "@goodstate/entities/entity";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import type { ScalarShape } from "@goodstate/schema/scalar-shape";
import type { Time } from "@goodstate/time";

import type { Reconciler } from "./reconciler";

/** Reconciler of a scalar shape, which writes the values that fit it into an `LWWRegister` entity. */
export class RegisterReconciler implements Reconciler {
	readonly #shape: ScalarShape<unknown>;

	constructor(shape: ScalarShape<unknown>) {
		this.#shape = shape;
	}

	public create(value: unknown, key: string, timestamp?: Time): LWWRegister<unknown> {
		return new LWWRegister(this.fit(value), key, timestamp);
	}

	/** Writes only a value that fits and changes what the store shows, so everything else keeps its timestamp. */
	public reconcile(entity: Entity, value: unknown): void {
		if (LWWRegister.is(entity) && !Object.is(entity.current, value) && this.#shape.matches(value)) {
			if (!Object.is(this.fit(entity.current), value)) entity.current = value;
		}
	}

	public conform(remote: Entity): Entity | undefined {
		if (LWWRegister.is(remote)) return remote.derive();
	}

	/** Returns `value`, or the default when it doesn't fit the shape. */
	public fit(value: unknown): unknown {
		return this.#shape.fit(value);
	}
}
