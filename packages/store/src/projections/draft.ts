import type { Entity } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { RGA } from "@goodstate/entities/kinds/rga";
import type { Readable, Reader, Shape, ShapesOf } from "@goodstate/schema/shape";

import type { Projector } from "./projector";
import { ListTracker } from "./tracker/list-tracker";
import { MapTracker } from "./tracker/map-tracker";
import { type ReadonlyTracker, type Tracked, Tracker } from "./tracker/tracker";

/** Reader that turns entities into the proxies one `Store.mutate` recipe edits, each copied as the recipe reads it. */
export class Draft<State> implements Reader<Tracked> {
	/** Proxy of the root entity that the recipe edits. */
	public readonly value: State;

	readonly #trackers = new Map<Entity, Tracker>();
	readonly #projector: Projector;

	constructor(entity: Entity, schema: Readable<State>, projector: Projector) {
		this.#projector = projector;
		this.value = schema.read({ entity }, this);
	}

	public scalar({ entity }: Tracked): unknown {
		return entity.current;
	}

	public list<Item>({ entity, parent }: Tracked, items: Shape<Item>): Item[] {
		RGA.assert(entity);

		return this.#add(new ListTracker(entity, items, this, parent));
	}

	public map<Fields extends object>(
		{ entity, parent }: Tracked,
		properties: ShapesOf<Fields>,
		defaults: Fields,
	): Fields {
		GMap.assert(entity);

		return this.#add(new MapTracker(entity, properties, defaults, this, parent));
	}

	/** Returns the tracker behind a proxy of this draft, or `undefined` for any other value. */
	public inspect(value: unknown): ReadonlyTracker | undefined {
		const tracker = Tracker.of(value);

		if (tracker?.drafts === this) return tracker;
	}

	/** Maps draft proxies and `Store.query` results back to their entities. */
	public identify(value: object): Entity | undefined {
		return Tracker.of(value)?.entity ?? this.#projector.identify(value);
	}

	/** Captures the entity's draft state before reconcile changes it. */
	public fill(entity: Entity): void {
		this.#trackers.get(entity)?.fill();
	}

	/** Gives `row` a tracker for `fill` to find, when the recipe read `list` without reading that row. */
	public capture(list: Entity, row: Entity): void {
		const tracker = this.#trackers.get(list);

		if (tracker instanceof ListTracker && !this.#trackers.has(row)) tracker.capture(row);
	}

	#add<Value extends object>(tracker: Tracker<Value>): Value {
		this.#trackers.set(tracker.entity, tracker);

		return tracker.proxy;
	}
}
