import type { Entity } from "@goodstate/entities/entity";
import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";

import type { Projector } from "./projector";

/** Projects primitive schemas from `LWWRegister` entities */
export class RegisterProjector implements Projector {
	public read(entity: Entity): unknown {
		return entity.current;
	}

	public track(entity: Entity): unknown {
		const value = entity.current;

		if (isArray(value)) return [...value];

		if (isObject(value)) return { ...value };

		return value;
	}

	public defer(entity: Entity): unknown {
		return this.track(entity);
	}
}
