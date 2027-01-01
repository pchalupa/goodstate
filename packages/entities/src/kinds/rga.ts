import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";
import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";
import { Time } from "@goodstate/time";

import type { Decoder, Encoded } from "../codable";
import { Entity } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";
import { RGAItemsUnplacedError } from "../errors/rga-items-unplaced-error";

/** Each insertion or move creates a distinct position. */
interface Position {
	readonly key: string;
	/** Unique identifier for this placement. */
	readonly at: Time;
	/** Previous position's timestamp, or `undefined` at the head. */
	readonly after: Time | undefined;
}

/**
 * Replicated list with deterministic ordering and permanent removals.
 *
 * @example
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 * import { RGA } from "@goodstate/entities/kinds/rga";
 *
 * const tags = new RGA([new LWWRegister("urgent"), new LWWRegister("backend")]);
 * const [urgent, backend] = tags.current;
 *
 * tags.current = [backend, new LWWRegister("api"), urgent];
 * tags.current.map((tag) => tag.current); // ["backend", "api", "urgent"]
 */
export class RGA<Value extends Entity> extends Entity<Value[], "RGA"> {
	readonly #items = new Map<string, Value>();
	readonly #cachedItems = new InvalidatableCache<Value[]>();
	/** Includes old positions because later inserts may still refer to them. */
	readonly #positions = new Map<string, Position>();
	readonly #currentPositions = new Map<string, Position>();
	readonly #tombstones = new Set<string>();

	/**
	 * Preserves the initial item order.
	 *
	 * @param key Shared by all copies. Defaults to a random UUID.
	 */
	constructor(items: Value[] = [], key?: string) {
		super("RGA", key);

		this.current = items;
	}

	/**
	 * Frozen live items, reused until membership or order changes.
	 *
	 * Concurrent inserts at the same position appear newest first.
	 */
	public get current(): Value[] {
		return this.#cachedItems.ensure(() => {
			const followers = new Map<string | undefined, Position[]>();

			const oldestFirst = [...this.#positions.values()];

			oldestFirst.sort((left, right) => left.at.compare(right.at));

			for (const position of oldestFirst) {
				const anchor = position.after?.toString();
				const siblings = followers.get(anchor) ?? [];

				siblings.push(position);
				followers.set(anchor, siblings);
			}

			const items: Value[] = [];
			const pending = [...(followers.get(undefined) ?? [])];

			for (let position = pending.pop(); position !== undefined; position = pending.pop()) {
				const item = this.#items.get(position.key);

				if (item && this.#currentPositions.get(position.key) === position) items.push(item);

				for (const follower of followers.get(position.at.toString()) ?? []) pending.push(follower);
			}

			Object.freeze(items);

			return items;
		});
	}

	/**
	 * Reorders live items and permanently removes omitted keys.
	 *
	 * Skips repeated and removed keys. Existing items merge only with items of the same kind.
	 */
	public set current(items: Value[]) {
		const before = this.current;
		const wanted = new Set<string>();

		for (const item of items) {
			if (this.#tombstones.has(item.key) || wanted.has(item.key)) continue;

			this.#adopt(item);
			wanted.add(item.key);
		}

		const removed = before.filter((item) => !wanted.has(item.key));

		for (const item of removed) this.#bury(item.key);

		const stable = new Set<string>();

		if (before.length > 0) {
			const indexes = new Map(before.map((item, index) => [item.key, index]));
			const tails: number[] = [];
			const previous = new Map<number, number | undefined>();

			for (const key of wanted) {
				const index = indexes.get(key);

				if (index === undefined) continue;

				let length = 0;
				let high = tails.length;

				while (length < high) {
					const middle = (length + high) >> 1;

					if (tails[middle] < index) length = middle + 1;
					else high = middle;
				}

				tails[length] = index;
				previous.set(index, tails[length - 1]);
			}

			for (let index = tails.at(-1); index !== undefined; index = previous.get(index)) stable.add(before[index].key);
		}

		let changed = removed.length > 0;
		let after: Time | undefined;

		for (const key of wanted) {
			if (!stable.has(key)) {
				this.#record({ key, at: Time.now(), after });
				changed = true;
			}

			after = this.#currentPositions.get(key)?.at;
		}

		if (changed) {
			const ordered: Value[] = [];

			for (const key of wanted) {
				const item = this.#items.get(key);

				if (item) ordered.push(item);
			}

			Object.freeze(ordered);
			this.#cachedItems.invalidate();
			this.#cachedItems.ensure(() => ordered);
			this.didChange();
		}
	}

	/** Number of live items. */
	public get size(): number {
		return this.#items.size;
	}

	/**
	 * Iterates a snapshot of the live item order.
	 *
	 * @example
	 * for (const tag of tags) console.log(tag.current);
	 */
	public [Symbol.iterator](): IterableIterator<Value> {
		return this.current.values();
	}

	/**
	 * Returns `undefined` for unknown or removed keys.
	 *
	 * @example
	 * tags.get(tagId)?.set(() => "urgent");
	 */
	public get(key: string): Value | undefined {
		return this.#items.get(key);
	}

	/**
	 * Transforms live items while preserving positions and tombstones.
	 *
	 * Returning `undefined` or changing a key omits the item without marking it removed.
	 *
	 * @example
	 * const open = tickets.derive((ticket) => {
	 * 	if (ticket.get("done")?.current !== true) return ticket;
	 * });
	 */
	public derive<Next extends Entity>(transform: (item: Value, key: string) => Next | undefined): RGA<Next> {
		const copy = new RGA<Next>([], this.key);

		for (const key of this.#tombstones) copy.#tombstones.add(key);

		for (const position of this.#positions.values()) copy.#record(position);

		for (const item of this.current) {
			const next = transform(item, item.key);

			if (next?.key === item.key) copy.#adopt(next);
		}

		return copy;
	}

	/**
	 * Removals win. Items with matching keys and kinds merge, and new items are adopted by reference.
	 *
	 * @example
	 * const local = RGA.decode(JSON.parse(saved), new Codec());
	 * local.merge(RGA.decode(JSON.parse(message), new Codec()));
	 */
	public merge(other: RGA<Value>): this {
		const before = this.current;
		const removed = this.#tombstones.size;
		const known = this.#positions.size;

		for (const key of other.#tombstones) this.#bury(key);

		for (const position of other.#positions.values()) this.#record(position);

		for (const item of other.current) this.#adopt(item);

		const after = this.current;
		const reordered = after.length !== before.length || after.some((item, index) => item !== before[index]);

		if (reordered || this.#tombstones.size > removed || this.#positions.size > known) this.didChange();

		return this;
	}

	/**
	 * Encodes live items in order, preserving positions and tombstones for future merges.
	 *
	 * @example
	 * localStorage.setItem("tags", JSON.stringify(tags.encode()));
	 */
	public encode(): Encoded<
		Encoded[],
		{ kind: "RGA"; tombstones: string[]; positions: Record<string, { key: string; after?: string }> }
	> {
		const positions: Record<string, { key: string; after?: string }> = {};

		for (const [id, { key, after }] of this.#positions) {
			positions[id] = { key };

			if (after !== undefined) positions[id].after = after.toString();
		}

		const tombstones = [...this.#tombstones];
		const data = this.current.map((item) => item.encode());

		tombstones.sort();

		return { key: this.key, data, metadata: { kind: this.kind, tombstones, positions } };
	}

	/**
	 * Restores the list and advances the local clock to account for its positions.
	 *
	 * @throws {EncodedEntityMalformedError} For malformed items, tombstones, positions or conflicting kinds under one
	 * key.
	 * @throws {TimestampMalformedError} For an invalid position timestamp.
	 * @throws {RGAItemsUnplacedError} For a live item without a reachable position.
	 *
	 * @example
	 * const tags = RGA.decode(JSON.parse(text), new Codec());
	 */
	public static decode(encoded: Encoded, decoder: Decoder): RGA<Entity> {
		const { data, metadata } = encoded;

		if (
			!isArray(data) ||
			!("tombstones" in metadata) ||
			!isArray(metadata.tombstones) ||
			!metadata.tombstones.every(isString) ||
			!("positions" in metadata) ||
			!isObject(metadata.positions) ||
			isArray(metadata.positions)
		) {
			throw new EncodedEntityMalformedError("RGA");
		}

		const positions = Object.entries(metadata.positions).map(([id, position]) => {
			if (
				!isObject(position) ||
				!isString(position.key) ||
				(position.after !== undefined && !isString(position.after))
			) {
				throw new EncodedEntityMalformedError("RGA");
			}

			return { id, key: position.key, after: position.after };
		});
		const items = [];

		for (const item of data) items.push(decoder.decode(item));

		const kinds = new Map(items.map((item) => [item.key, item.kind]));

		if (items.some((item) => kinds.get(item.key) !== item.kind)) throw new EncodedEntityMalformedError("RGA");

		const list = new RGA<Entity>([], encoded.key);

		for (const key of metadata.tombstones) list.#tombstones.add(key);

		for (const position of positions) {
			const at = Time.fromTimestamp(position.id);
			let after: Time | undefined;

			if (position.after !== undefined) after = Time.fromTimestamp(position.after);

			Time.receive(at);
			list.#record({ key: position.key, at, after });
		}

		for (const item of items) list.#adopt(item);

		const placed = new Set(list.current.map((item) => item.key));
		const unplaced = [...list.#items.keys()].filter((key) => !placed.has(key));

		if (unplaced.length > 0) throw new RGAItemsUnplacedError(unplaced);

		return list;
	}

	/**
	 * Checks the list kind without inspecting its items.
	 *
	 * @example
	 * if (RGA.is(entity)) console.log(entity.size);
	 */
	public static override is(entity: unknown): entity is RGA<Entity> {
		return entity instanceof RGA;
	}

	/**
	 * Narrows to a list without checking individual items.
	 *
	 * @throws {EntityMismatchError} If the value isn't an `RGA`.
	 *
	 * @example
	 * const tags = settings.get("tags");
	 *
	 * RGA.assert(tags);
	 * tags.size; // the number of live tags
	 */
	public static override assert(entity: unknown): asserts entity is RGA<Entity> {
		if (!RGA.is(entity)) throw new EntityMismatchError("RGA");
	}

	/** A removed key can never become live again. */
	#adopt(item: Value): void {
		const live = this.#items.get(item.key);

		if (live !== item) {
			if (live) {
				if (live.kind === item.kind) live.merge(item);
			} else if (!this.#tombstones.has(item.key)) {
				this.#items.set(item.key, item);
				this.#cachedItems.invalidate();
			}
		}
	}

	#record(position: Position): void {
		const id = position.at.toString();

		if (!this.#positions.has(id)) {
			this.#positions.set(id, position);

			const current = this.#currentPositions.get(position.key);

			if (!current || position.at.isAfter(current.at)) this.#currentPositions.set(position.key, position);

			this.#cachedItems.invalidate();
		}
	}

	#bury(key: string): void {
		this.#items.delete(key);
		this.#tombstones.add(key);
		this.#cachedItems.invalidate();
	}
}
