import { Entity } from "@goodstate/entities/entity";
import type { RGA } from "@goodstate/entities/kinds/rga";
import { isObject } from "@goodstate/guards/is-object";
import type { Reader, Shape } from "@goodstate/schema/shape";

import { type Tracked, Tracker } from "./tracker";

/** Tracker of a list in a draft, which answers `length` and item reads before filling the whole list. */
export class ListTracker<Item> extends Tracker<Item[]> {
	public override readonly entity: RGA<Entity>;

	readonly #items: Shape<Item>;
	/** Whether `target` still lacks the rows. */
	#unfilled = true;
	/** Stands in the filled list for every object or list the recipe hasn't read, and never leaves this tracker. */
	#placeholder: Item | undefined;
	/** Rows of the entity as this tracker first read them. */
	#rows: readonly Entity[] | undefined;
	/** Draft values of the rows read while `target` didn't hold them. */
	#reads: Map<Entity, Item> | undefined;

	constructor(entity: RGA<Entity>, items: Shape<Item>, drafts: Reader<Tracked>, parent: Tracker | undefined) {
		super([], drafts, parent);
		this.entity = entity;
		this.#items = items;
	}

	public override get(target: Item[], key: string | symbol): unknown {
		if (this.#unfilled) {
			if (key === "length") return this.#rows?.length ?? this.entity.size;

			const row: unknown = Reflect.get(this.#snapshot(), key);

			if (Entity.is(row)) return this.#read(row);
		}

		return super.get(target, key);
	}

	public has(target: Item[], key: string | symbol): boolean {
		this.fill();

		return Reflect.has(target, key);
	}

	public ownKeys(target: Item[]): ArrayLike<string | symbol> {
		this.fill();

		return Reflect.ownKeys(target);
	}

	/** Copies the list, with a placeholder for every object or list the recipe hasn't read. */
	public fill(): void {
		if (this.#unfilled) {
			const placeholder = this.#items.createDefault();

			if (isObject(placeholder)) this.#placeholder = placeholder;

			for (const row of this.#snapshot()) {
				this.target.push(this.#reads?.get(row) ?? this.#placeholder ?? this.track(row, this.#items));
			}

			this.#unfilled = false;
		}
	}

	/** Reads `row`, so the draft has a tracker for it. */
	public capture(row: Entity): void {
		this.#read(row);
	}

	public unread(key: string | number): Entity | undefined {
		this.fill();

		if (this.#isPlaceholder(Reflect.get(this.target, key))) return this.#snapshot()[Number(key)];
	}

	/** Reads the row behind a placeholder, which is still at its first index because moving an item reads it. */
	protected settle(key: string | symbol): unknown {
		this.fill();

		const item: unknown = Reflect.get(this.target, key, this.proxy);

		if (this.#isPlaceholder(item)) {
			const index = Number(key);
			const row = this.#snapshot()[index];

			this.target[index] = this.#reads?.get(row) ?? this.track(row, this.#items);

			return this.target[index];
		}

		return item;
	}

	protected prepare(): void {
		this.fill();
	}

	/** Returns the draft value of `row`, the same one however often it's read. */
	#read(row: Entity): Item {
		let item = this.#reads?.get(row);

		if (item === undefined) {
			item = this.track(row, this.#items);
			this.#reads ??= new Map();
			this.#reads.set(row, item);
		}

		return item;
	}

	#isPlaceholder(item: unknown): boolean {
		return item !== undefined && item === this.#placeholder;
	}

	#snapshot(): readonly Entity[] {
		this.#rows ??= this.entity.current;

		return this.#rows;
	}
}
