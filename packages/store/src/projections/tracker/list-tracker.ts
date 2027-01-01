import { Entity } from "@goodstate/entities/entity";
import type { RGA } from "@goodstate/entities/kinds/rga";
import { isArray } from "@goodstate/guards/is-array";

import type { Projector } from "../projector";
import { Tracker } from "./tracker";
import type { Trackers } from "./trackers";

/** Reads length and individual items without copying the entire list. */
export class ListTracker extends Tracker<RGA<Entity>, unknown[]> {
	readonly #item: Projector;
	#items: readonly Entity[] | undefined;

	constructor(entity: RGA<Entity>, parent: Tracker | undefined, trackers: Trackers, item: Projector) {
		super(entity, [], parent, trackers);
		this.#item = item;
	}

	public override get(target: object, key: string | symbol): unknown {
		if (
			key === "push" ||
			key === "pop" ||
			key === "shift" ||
			key === "unshift" ||
			key === "splice" ||
			key === "reverse"
		) {
			return (...args: unknown[]) => {
				this.write();

				const result: unknown = Reflect.apply(Array.prototype[key], this.target, args);

				if (key === "reverse") return this.proxy;

				if (key === "splice" && isArray(result)) {
					return result.map((item) => {
						if (Entity.is(item)) return this.#item.track(item, this.trackers, this);

						return item;
					});
				}

				if ((key === "pop" || key === "shift") && Entity.is(result)) {
					return this.#item.track(result, this.trackers, this);
				}

				return result;
			};
		}

		if (!this.filled) {
			if (key === "length") return this.#items?.length ?? this.entity.size;

			const item: unknown = Reflect.get(this.#snapshot(), key);

			if (Entity.is(item)) return this.track(item, key);
		}

		return super.get(target, key);
	}

	protected seed(): void {
		for (const row of this.#snapshot()) this.target.push(this.#item.defer(row, this.trackers));
	}

	protected child(): Projector {
		return this.#item;
	}

	protected deferred(_key: string | symbol, value: unknown): value is Entity {
		return Entity.is(value);
	}

	#snapshot(): readonly Entity[] {
		this.#items ??= this.entity.current;

		return this.#items;
	}
}
