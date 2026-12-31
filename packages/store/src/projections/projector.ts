import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { RGA } from "@goodstate/entities/kinds/rga";
import type { Readable, Reader, Shape, ShapesOf } from "@goodstate/schema/shape";

import { ProjectionCache } from "./projection-cache";

/** Reader that turns entities into the frozen snapshots `Store.query` hands out. */
export class Projector implements Reader<Entity> {
	readonly #cache = new ProjectionCache();

	/** Returns the entity behind a list or object this projector returned. */
	public identify(value: object): Entity | undefined {
		return this.#cache.identify(value);
	}

	/** Drops the value kept for `entity`, and tells whether there was one. */
	public invalidate(entity: Entity): boolean {
		return this.#cache.invalidate(entity);
	}

	public scalar(entity: Entity): unknown {
		return entity.current;
	}

	public list<Item>(entity: Entity, items: Shape<Item>, schema: Readable<Item[]>): Item[] {
		RGA.assert(entity);

		let list = this.#cache.get(entity, schema);

		if (list === undefined) {
			list = entity.current.map((row) => items.read(row, this));
			this.#cache.set(entity, schema, list);
		}

		return list;
	}

	public map<State extends object>(
		entity: Entity,
		properties: ShapesOf<State>,
		defaults: State,
		schema: Readable<State>,
	): State {
		GMap.assert(entity);

		let state = this.#cache.get(entity, schema);

		if (state === undefined) {
			state = { ...defaults };

			for (const name in properties) {
				const shape = properties[name];
				const field = entity.get(name);

				if (field) {
					state[name] = shape.read(field, this);
				} else {
					state[name] = shape.createDefault();
				}
			}

			this.#cache.set(entity, schema, state);
		}

		return state;
	}
}
