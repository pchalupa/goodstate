import { Entity } from "@goodstate/entities/entity";
import type { RGA } from "@goodstate/entities/kinds/rga";

import { Tracker } from "./tracker";

/** Tracks a list in a draft */
export class ListTracker extends Tracker<RGA<Entity>, unknown[]> {
	private items: readonly Entity[] | undefined;

	public override get(target: object, key: string | symbol): unknown {
		if (!this.filled) {
			if (key === "length") return this.items?.length ?? this.entity.size;

			const item: unknown = Reflect.get(this.snapshot(), key);

			if (Entity.is(item)) return this.track(item);
		}

		return super.get(target, key);
	}

	protected seed(): void {
		for (const item of this.snapshot()) this.target.push(this.trackers.defer(item));
	}

	protected deferred(_key: string | symbol, value: unknown): value is Entity {
		return Entity.is(value);
	}

	private snapshot(): readonly Entity[] {
		this.items ??= this.entity.current;

		return this.items;
	}
}
