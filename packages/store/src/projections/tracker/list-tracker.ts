import type { Entity } from "@goodstate/entities/entity";
import type { RGA } from "@goodstate/entities/kinds/rga";

import type { Projector } from "../projector";
import { Tracker } from "./tracker";
import type { Trackers } from "./trackers";

/** Tracks a list in a draft */
export class ListTracker extends Tracker<RGA<Entity>, unknown[]> {
	private item: Projector;
	private items: readonly Entity[] | undefined;

	constructor(entity: RGA<Entity>, parent: Tracker | undefined, trackers: Trackers, item: Projector) {
		super(entity, [], parent, trackers);
		this.item = item;
	}

	public override get(target: object, key: string | symbol): unknown {
		if (!this.filled) {
			if (key === "length") return this.items?.length ?? this.entity.size;

			if (this.isIndex(key)) {
				const item = this.snapshot()[Number(key)];

				if (item) return this.track(item, key);
			}
		}

		return super.get(target, key);
	}

	protected seed(): void {
		for (const row of this.snapshot()) this.target.push(this.item.defer(row, this.trackers));
	}

	protected child(key: string | symbol): Projector | undefined {
		if (this.isIndex(key)) return this.item;
	}

	protected deferred(key: string | symbol, value: unknown): value is Entity {
		return typeof value === "object" && this.isIndex(key) && this.items?.[Number(key)] === value;
	}

	private isIndex(key: string | symbol): key is string {
		const index = /^(?:0|[1-9]\d*)$/;

		return typeof key === "string" && index.test(key);
	}

	private snapshot(): readonly Entity[] {
		this.items ??= this.entity.current;

		return this.items;
	}
}
