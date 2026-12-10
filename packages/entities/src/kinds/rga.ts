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

/** One time a key was put in the list: when, and after which earlier position. */
interface Position {
	key: string;
	at: Time;
	after: Time | undefined;
}

/**
 * Replicated list of child entities whose order converges and whose removals stay removed.
 *
 * @example
 * const tags = new RGA([new LWWRegister("urgent"), new LWWRegister("backend")]);
 * const [urgent, backend] = tags.current;
 *
 * tags.current = [backend, new LWWRegister("api"), urgent];
 */
export class RGA<Value extends Entity> extends Entity<Value[]> implements EntityDelegate {
	private items = new Map<string, Value>();
	private cachedItems = new InvalidatableCache<Value[]>();
	private positions = new Map<string, Position>();
	private currentPositions = new Map<string, Position>();
	private tombstones = new Set<string>();

	constructor(items: Value[] = [], key?: string) {
		super("RGA", key);

		this.current = items;
	}

	/** Live items as a frozen array, each at its newest position; every position is followed by the ones made after it, newest first. */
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

	/** Makes the list hold exactly `items` in that order, moving as few items as possible. */
	public set current(items: Value[]) {
		if (this.holds(items)) return;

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

		if (changed) this.didChange();
	}

	/** Whether `items` are the live items, in the same order */
	public holds(items: Value[]): boolean {
		const current = this.current;

		return current.length === items.length && current.every((item, index) => item === items[index]);
	}

	public get size(): number {
		return this.items.size;
	}

	public [Symbol.iterator](): IterableIterator<Value> {
		return this.current.values();
	}

	/** Returns the item with `key`, or `undefined` when it's missing or removed */
	public get(key: string): Value | undefined {
		return this.items.get(key);
	}

	/** Returns a copy with each item replaced by `transform`'s result, leaving out items it returns `undefined` or a different key for, without tombstoning them */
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

	public entityDidChange(child: Entity): void {
		this.didChange(child);
	}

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

	public static decode(encoded: Encoded, decoder: Decoder): RGA<Entity> {
		RGA.assertEncoded(encoded);

		const items = encoded.data.map((item) => decoder.decode(item));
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

	public static override is(entity: unknown): entity is RGA<Entity> {
		return entity instanceof RGA;
	}

	public static override assert(entity: unknown): asserts entity is RGA<Entity> {
		if (!RGA.is(entity)) throw new EntityMismatchError("RGA");
	}

	/** Makes `item` live, or merges it into the live item with its key; ignores removed keys. */
	private adopt(item: Value): void {
		const live = this.items.get(item.key);

		if (live !== item) {
			if (live) {
				live.merge(item);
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
