import { Entity } from "@goodstate/entities/entity";
import type { RGA } from "@goodstate/entities/kinds/rga";

import type { Projector } from "../projector";
import { Tracker } from "./tracker";
import type { Trackers } from "./trackers";

/** Tracker of a list in a draft, which answers `length` and item reads before filling the whole list. */
export class ListTracker extends Tracker<RGA<Entity>, unknown[]> {
	private item: Projector;
	/** Rows of the entity as this tracker first read them. */
	private items: readonly Entity[] | undefined;

	constructor(entity: RGA<Entity>, parent: Tracker | undefined, trackers: Trackers, item: Projector) {
		super(entity, [], parent, trackers);
		this.item = item;
	}

	public override get(target: object, key: string | symbol): unknown {
		if (!this.filled) {
			if (key === "length") return this.items?.length ?? this.entity.size;

			const item: unknown = Reflect.get(this.snapshot(), key);

			if (Entity.is(item)) return this.track(item, key);
		}

		return super.get(target, key);
	}

	protected seed(): void {
		for (const row of this.snapshot()) this.target.push(this.item.defer(row, this.trackers));
	}

	protected child(): Projector {
		return this.item;
	}

	protected deferred(_key: string | symbol, value: unknown): value is Entity {
		return Entity.is(value);
	}

	private snapshot(): readonly Entity[] {
		this.items ??= this.entity.current;

		return this.items;
	}
}
