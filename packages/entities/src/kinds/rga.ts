import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";
import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";
import { Time } from "@goodstate/time";

import type { Decoder, Encoded } from "../codable";
import { Entity, type EntityDelegate } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";
import { RGAItemsUnplacedError } from "../errors/rga-items-unplaced-error";

/** One placement of a key in the list, made when the key was added or moved. */
interface Position {
	key: string;
	/** When the key was placed, which also identifies the position. */
	at: Time;
	/** `at` of the position this one follows, or `undefined` at the head of the list. */
	after: Time | undefined;
}

/**
 * Replicated growable array (RGA): a list of child entities whose order converges and whose removals stay removed.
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
export class RGA<Value extends Entity> extends Entity<Value[]> implements EntityDelegate {
	private items = new Map<string, Value>();
	private cachedItems = new InvalidatableCache<Value[]>();
	/** Every position ever recorded, keyed by its `at` timestamp. */
	private positions = new Map<string, Position>();
	/** Newest position of each key. */
	private currentPositions = new Map<string, Position>();
	private tombstones = new Set<string>();

	/**
	 * Creates a list holding `items` in order.
	 *
	 * @param key Identity every replica's copy must share. A new random UUID when omitted.
	 */
	constructor(items: Value[] = [], key?: string) {
		super("RGA", key);

		this.current = items;
	}

	/**
	 * Live items as a frozen array, each at its newest position, kept as the same array until items are added, removed
	 * or moved.
	 *
	 * Every position is followed by the ones placed after it, newest first, so concurrent inserts at the same place end
	 * up in the same order on every replica.
	 */
	public get current(): Value[] {
		return this.cachedItems.ensure(() => {
			const followers = new Map<string | undefined, Position[]>();

			const oldestFirst = [...this.positions.values()];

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
				const item = this.items.get(position.key);

				if (item && this.currentPositions.get(position.key) === position) items.push(item);

				for (const follower of followers.get(position.at.toString()) ?? []) pending.push(follower);
			}

			Object.freeze(items);

			return items;
		});
	}

	/**
	 * Makes the list hold exactly `items` in that order, moving as few items as possible.
	 *
	 * Repeated and removed keys are skipped, and an item under a live key merges into the live one, which stays as it is
	 * when their kinds differ.
	 */
	public set current(items: Value[]) {
		const before = this.current;
		const wanted = new Set<string>();

		for (const item of items) {
			if (this.tombstones.has(item.key) || wanted.has(item.key)) continue;

			this.adopt(item);
			wanted.add(item.key);
		}

		const removed = before.filter((item) => !wanted.has(item.key));

		for (const item of removed) this.bury(item.key);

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
				this.record({ key, at: Time.now(), after });
				changed = true;
			}

			after = this.currentPositions.get(key)?.at;
		}

		if (changed) {
			const ordered: Value[] = [];

			for (const key of wanted) {
				const item = this.items.get(key);

				if (item) ordered.push(item);
			}

			Object.freeze(ordered);
			this.cachedItems.invalidate();
			this.cachedItems.ensure(() => ordered);
			this.didChange();
		}
	}

	/** Number of live items. */
	public get size(): number {
		return this.items.size;
	}

	/**
	 * Iterates the live items in order, unaffected by changes made during the iteration.
	 *
	 * @example
	 * for (const tag of tags) console.log(tag.current);
	 */
	public [Symbol.iterator](): IterableIterator<Value> {
		return this.current.values();
	}

	/**
	 * Returns the item with `key`, or `undefined` when it's missing or removed.
	 *
	 * @example
	 * tags.get(tagId)?.set(() => "urgent");
	 */
	public get(key: string): Value | undefined {
		return this.items.get(key);
	}

	/**
	 * Returns a copy with each item replaced by `transform`'s result, leaving out items it returns `undefined` or another
	 * key for.
	 *
	 * Left-out items aren't removed, since the copy keeps every position and tombstone. The items it keeps report their
	 * changes to the copy from then on.
	 *
	 * @example
	 * const open = tickets.derive((ticket) => {
	 * 	if (ticket.get("done")?.current !== true) return ticket;
	 * });
	 */
	public derive<Next extends Entity>(transform: (item: Value, key: string) => Next | undefined): RGA<Next> {
		const copy = new RGA<Next>([], this.key);

		for (const key of this.tombstones) copy.tombstones.add(key);

		for (const position of this.positions.values()) copy.record(position);

		for (const item of this.current) {
			const next = transform(item, item.key);

			if (next?.key === item.key) copy.adopt(next);
		}

		return copy;
	}

	/**
	 * Merges `other`, a copy of this list from another replica, where removals win and items with the same key and kind
	 * merge.
	 *
	 * Items only `other` holds move into this list and report their changes to it from then on.
	 *
	 * @example
	 * tags.merge(RGA.decode(JSON.parse(message), new Codec()));
	 */
	public merge(other: RGA<Value>): this {
		const before = this.current;
		const removed = this.tombstones.size;
		const known = this.positions.size;

		for (const key of other.tombstones) this.bury(key);

		for (const position of other.positions.values()) this.record(position);

		for (const item of other.current) this.adopt(item);

		const after = this.current;
		const reordered = after.length !== before.length || after.some((item, index) => item !== before[index]);

		if (reordered || this.tombstones.size > removed || this.positions.size > known) this.didChange();

		return this;
	}

	/** Reports an item's change to this list's delegate, with the item as `child`. */
	public entityDidChange(child: Entity): void {
		this.didChange(child);
	}

	/**
	 * Returns the list in encoded form: live items in order in `data`, and the positions and tombstones merges need in
	 * `metadata`.
	 *
	 * @example
	 * localStorage.setItem("tags", JSON.stringify(tags.encode()));
	 */
	public encode(): Encoded<
		Encoded[],
		{ kind: string; tombstones: string[]; positions: Record<string, { key: string; after?: string }> }
	> {
		const positions: Record<string, { key: string; after?: string }> = {};

		for (const [id, { key, after }] of this.positions) {
			positions[id] = { key };

			if (after !== undefined) positions[id].after = after.toString();
		}

		const tombstones = [...this.tombstones];
		const data = this.current.map((item) => item.encode());

		tombstones.sort();

		return { key: this.key, data, metadata: { kind: this.kind, tombstones, positions } };
	}

	/**
	 * Decodes a list, decoding its items with `decoder` and advancing the local clock to its newest position.
	 *
	 * @throws {EncodedEntityMalformedError} When `data` isn't an array or holds items of two kinds under one key, or when
	 * the tombstones or positions are malformed.
	 * @throws {TimestampMalformedError} When a position's timestamp can't be parsed.
	 * @throws {RGAItemsUnplacedError} When an item has no position that places it in the list.
	 *
	 * @example
	 * const tags = RGA.decode(JSON.parse(text), new Codec());
	 */
	public static decode(encoded: Encoded, decoder: Decoder): RGA<Entity> {
		RGA.assertEncoded(encoded);

		const items = encoded.data.map((item) => decoder.decode(item));
		const kinds = new Map(items.map((item) => [item.key, item.kind]));

		if (items.some((item) => kinds.get(item.key) !== item.kind)) throw new EncodedEntityMalformedError("RGA");

		const list = new RGA<Entity>([], encoded.key);

		for (const key of encoded.metadata.tombstones) list.tombstones.add(key);

		for (const [id, position] of Object.entries(encoded.metadata.positions)) {
			const at = Time.fromTimestamp(id);
			let after: Time | undefined;

			if (position.after !== undefined) after = Time.fromTimestamp(position.after);

			Time.receive(at);
			list.record({ key: position.key, at, after });
		}

		for (const item of items) list.adopt(item);

		const placed = new Set(list.current.map((item) => item.key));
		const unplaced = [...list.items.keys()].filter((key) => !placed.has(key));

		if (unplaced.length > 0) throw new RGAItemsUnplacedError(unplaced);

		return list;
	}

	/**
	 * Checks whether `entity` is a list, whatever its items.
	 *
	 * @example
	 * if (RGA.is(entity)) console.log(entity.size);
	 */
	public static override is(entity: unknown): entity is RGA<Entity> {
		return entity instanceof RGA;
	}

	/**
	 * Asserts that `entity` is a list, whatever its items.
	 *
	 * @throws {EntityMismatchError} When it isn't.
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

	/** Makes `item` live, or merges it into the live item with its key when their kinds match; ignores removed keys. */
	private adopt(item: Value): void {
		const live = this.items.get(item.key);

		if (live !== item) {
			if (live) {
				if (live.kind === item.kind) live.merge(item);
			} else if (!this.tombstones.has(item.key)) {
				this.items.set(item.key, item);
				item.delegate = this;
				this.cachedItems.invalidate();
			}
		}
	}

	/** Stores `position` unless known. */
	private record(position: Position): void {
		const id = position.at.toString();

		if (!this.positions.has(id)) {
			this.positions.set(id, position);

			const current = this.currentPositions.get(position.key);

			if (!current || position.at.isAfter(current.at)) this.currentPositions.set(position.key, position);

			this.cachedItems.invalidate();
		}
	}

	/** Detaches the item under `key` and marks the key removed. */
	private bury(key: string): void {
		const item = this.items.get(key);

		if (item) item.delegate = undefined;

		this.items.delete(key);
		this.tombstones.add(key);
		this.cachedItems.invalidate();
	}

	private static assertEncoded(
		encoded: Encoded,
	): asserts encoded is Encoded<
		readonly unknown[],
		{ kind: string; tombstones: readonly string[]; positions: Record<string, { key: string; after?: string }> }
	> {
		const { data, metadata } = encoded;
		const tombstones = "tombstones" in metadata ? metadata.tombstones : undefined;
		const positions = "positions" in metadata ? metadata.positions : undefined;

		if (
			!isArray(data) ||
			!isArray(tombstones) ||
			!tombstones.every(isString) ||
			!isObject(positions) ||
			isArray(positions) ||
			!Object.values(positions).every(
				(position) =>
					isObject(position) &&
					"key" in position &&
					isString(position.key) &&
					(!("after" in position) || position.after === undefined || isString(position.after)),
			)
		) {
			throw new EncodedEntityMalformedError("RGA");
		}
	}
}
