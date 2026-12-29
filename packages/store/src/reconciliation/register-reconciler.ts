import type { Entity } from "@goodstate/entities/entity";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import type { Time } from "@goodstate/time";

import type { Reconciler } from "./reconciler";

/** Reconciler of a scalar shape, which writes its value into an `LWWRegister` entity. */
export class RegisterReconciler implements Reconciler {
	readonly #defaultValue: unknown;

	constructor(defaultValue: unknown) {
		this.#defaultValue = defaultValue;
	}

	public create(value: unknown, key: string, timestamp?: Time): LWWRegister<unknown> {
		return new LWWRegister(value ?? this.#defaultValue, key, timestamp);
	}

	/** Writes only when the value differs by `Object.is`, so unchanged values keep their timestamp. */
	public reconcile(entity: Entity, value: unknown): void {
		if (LWWRegister.is(entity) && !Object.is(entity.current, value)) {
			entity.current = value;
		}
	}

	public conform(remote: Entity): Entity | undefined {
		if (LWWRegister.is(remote)) return remote.derive();
	}
}
