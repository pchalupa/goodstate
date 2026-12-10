import { Time } from "@goodstate/time";
import { afterEach, describe, expect, it, vi } from "vitest";

import { Codec } from "../codec";
import type { Entity } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";
import { RGAItemsUnplacedError } from "../errors/rga-items-unplaced-error";
import { LWWMap } from "./lww-map";
import { LWWRegister } from "./lww-register";
import { RGA } from "./rga";

const fork = (rga: RGA<Entity>) => RGA.decode(JSON.parse(JSON.stringify(rga.encode())), new Codec());

const sync = (left: RGA<Entity>, right: RGA<Entity>): void => {
	left.merge(fork(right));
	right.merge(fork(left));
};

type EncodedPosition = ReturnType<RGA<Entity>["encode"]>["metadata"]["positions"][string];

const positionsOf = (rga: RGA<Entity>) => Object.values(rga.encode().metadata.positions);

const positionOf = (encoded: ReturnType<RGA<Entity>["encode"]>, key: string): [string, EncodedPosition] => {
	const found = Object.entries(encoded.metadata.positions).find(([, position]) => position.key === key);

	if (found === undefined) throw new Error(`No position of ${key}.`);

	return found;
};

const tombstones = (rga: RGA<Entity>): Set<string> => new Set(rga.encode().metadata.tombstones);

const push = <Value extends Entity>(rga: RGA<Value>, item: Value): void => {
	rga.current = [...rga.current, item];
};

const remove = <Value extends Entity>(rga: RGA<Value>, key: string): void => {
	rga.current = rga.current.filter((item) => item.key !== key);
};

const insertAfter = <Value extends Entity>(rga: RGA<Value>, item: Value, anchorKey?: string): void => {
	const items = [...rga.current];
	let index = 0;

	if (anchorKey !== undefined) index = items.findIndex((candidate) => candidate.key === anchorKey) + 1;

	items.splice(index, 0, item);
	rga.current = items;
};

const move = <Value extends Entity>(rga: RGA<Value>, key: string, anchorKey?: string): void => {
	const moved = rga.get(key);

	if (moved === undefined) return;

	const items = rga.current.filter((item) => item.key !== key);
	let index = 0;

	if (anchorKey !== undefined) index = items.findIndex((candidate) => candidate.key === anchorKey) + 1;

	items.splice(index, 0, moved);
	rga.current = items;
};

const seeded = (seed: number): (() => number) => {
	let state = seed;

	return () => {
		state = (state + 0x6d2b79f5) | 0;

		let value = Math.imul(state ^ (state >>> 15), 1 | state);

		value = (value + Math.imul(value ^ (value >>> 7), 61 | value)) ^ value;

		return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
	};
};

describe("RGA", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("guards an RGA", () => {
		expect(RGA.is(new RGA([new LWWRegister("value")]))).toBeTruthy();
		expect(RGA.is(new LWWMap({}))).toBeFalsy();
	});

	it("asserts an RGA", () => {
		expect(() => RGA.assert(new RGA([new LWWRegister("value")]))).not.toThrow();
		expect(() => RGA.assert(new LWWMap({}))).toThrow(EntityMismatchError);
	});

	it("encodes its items in order", () => {
		const first = new LWWRegister("first", "a");
		const second = new LWWRegister("second", "b");
		const rga = new RGA([first, second], "items");

		expect(rga.encode()).toStrictEqual({
			key: "items",
			data: [first.encode(), second.encode()],
			metadata: { kind: "RGA", tombstones: [], positions: expect.any(Object) },
		});
		expect(positionsOf(rga).map(({ key }) => key)).toStrictEqual(["a", "b"]);
	});

	it("encodes its items in visible order after moves, inserts and merges", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")], "items");
		const keyOf = (encoded: { key: string }) => encoded.key;

		move(rga, "a", "c");
		insertAfter(rga, new LWWRegister("4", "d"), "b");
		expect(rga.encode().data.map(keyOf)).toStrictEqual(rga.current.map((item) => item.key));

		const other = fork(rga);

		move(other, "b");
		push(other, new LWWRegister("5", "e"));
		sync(rga, other);

		expect(rga.encode().data.map(keyOf)).toStrictEqual(rga.current.map((item) => item.key));
		expect(other.encode()).toStrictEqual(rga.encode());
	});

	it("round-trips order, superseded positions and tombstones", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")], "items");

		move(rga, "a", "c");
		remove(rga, "b");

		const copy = fork(rga);

		expect(copy.current.map((item) => item.key)).toStrictEqual(["c", "a"]);
		expect(copy.encode()).toStrictEqual(rga.encode());
		expect(positionsOf(rga)).toHaveLength(4);
	});

	it("encodes a head position without after and links later positions by timestamp", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items");
		const encoded = rga.encode();
		const [headAt, head] = positionOf(encoded, "a");
		const [, tail] = positionOf(encoded, "b");

		expect(head).toStrictEqual({ key: "a" });
		expect(tail).toStrictEqual({ key: "b", after: headAt });
	});

	it("rejects an encoding without positions or tombstones, or with an unknown anchor", () => {
		const encoded = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items").encode();
		const [headAt, head] = positionOf(encoded, "a");
		const [tailAt, tail] = positionOf(encoded, "b");
		const withoutPositions = { ...encoded, metadata: { kind: "RGA", tombstones: [] } };
		const withoutTombstones = { ...encoded, metadata: { kind: "RGA", positions: encoded.metadata.positions } };
		const unknownAnchor = {
			...encoded,
			metadata: {
				...encoded.metadata,
				positions: { [headAt]: head, [tailAt]: { ...tail, after: new Time(9, 0, "other").toString() } },
			},
		};

		expect(() => RGA.decode(withoutPositions, new Codec())).toThrow(EncodedEntityMalformedError);
		expect(() => RGA.decode(withoutTombstones, new Codec())).toThrow(EncodedEntityMalformedError);
		expect(() => RGA.decode(unknownAnchor, new Codec())).toThrow(new RGAItemsUnplacedError(["b"]));
	});

	it("rejects an encoding whose positions loop without reaching the head", () => {
		const encoded = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items").encode();
		const [headAt, head] = positionOf(encoded, "a");
		const first = new Time(1, 0, "other").toString();
		const second = new Time(2, 0, "other").toString();
		const positions = { [headAt]: head, [first]: { key: "b", after: second }, [second]: { key: "x", after: first } };
		const looped = { ...encoded, metadata: { ...encoded.metadata, positions } };

		expect(() => RGA.decode(looped, new Codec())).toThrow(new RGAItemsUnplacedError(["b"]));
	});

	it("receives every decoded position timestamp and mints later ones", () => {
		const encoded = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items").encode();
		const receive = vi.spyOn(Time, "receive");
		const copy = RGA.decode(encoded, new Codec());
		const ats = Object.keys(encoded.metadata.positions);
		const decoded = ats.map((at) => Time.fromTimestamp(at));

		expect(receive.mock.calls.map(([time]) => time.toString()).slice(-ats.length)).toStrictEqual(ats);

		push(copy, new LWWRegister("3", "c"));

		const [addedAt] = positionOf(copy.encode(), "c");
		const added = Time.fromTimestamp(addedAt);

		for (const at of decoded) expect(added.isAfter(at)).toBe(true);
	});

	it("rejects an item without a position and malformed position fields", () => {
		const encoded = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items").encode();
		const [headAt, head] = positionOf(encoded, "a");
		const [tailAt, tail] = positionOf(encoded, "b");
		const withPositions = (positions: unknown) => ({ ...encoded, metadata: { ...encoded.metadata, positions } });
		const numericTombstones = { ...encoded, metadata: { ...encoded.metadata, tombstones: [1] } };

		expect(() => RGA.decode(withPositions({ [headAt]: head }), new Codec())).toThrow(new RGAItemsUnplacedError(["b"]));
		expect(() => RGA.decode(withPositions({ [headAt]: { key: 1 }, [tailAt]: tail }), new Codec())).toThrow(
			EncodedEntityMalformedError,
		);
		expect(() => RGA.decode(withPositions({ [headAt]: head, [tailAt]: { ...tail, after: 1 } }), new Codec())).toThrow(
			EncodedEntityMalformedError,
		);
		expect(() => RGA.decode(numericTombstones, new Codec())).toThrow(EncodedEntityMalformedError);
	});

	it("derives by leaving out items without tombstoning them, keeping tombstones and positions", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")], "items");

		remove(rga, "c");

		const copy = rga.derive(() => undefined);

		expect(copy.size).toBe(0);
		expect(copy.key).toBe("items");
		expect(tombstones(copy)).toStrictEqual(tombstones(rga));
		expect(copy.encode().metadata).toStrictEqual(rga.encode().metadata);
	});

	it("derives by replacing items in place", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")], "items");
		const reposition = new LWWRegister(2, "b");

		const copy = rga.derive((item) => (item.key === "b" ? reposition : item));

		expect(copy.current.map((item) => item.key)).toStrictEqual(["a", "b", "c"]);
		expect(copy.get("b")).toBe(reposition);
	});

	it("derives without letting a reposition change the key", () => {
		const rga = new RGA([new LWWRegister("1", "a")], "items");

		const copy = rga.derive(() => new LWWRegister("1", "z"));

		expect(copy.size).toBe(0);
	});

	it("encodes removed keys", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items");

		remove(rga, "a");

		expect(rga.encode().metadata.tombstones).toStrictEqual(["a"]);
		expect(positionsOf(rga)).toStrictEqual([{ key: "a" }, { key: "b", after: expect.any(String) }]);
	});

	it("counts its items without removed ones", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);

		expect(rga.size).toBe(2);
		remove(rga, "a");
		expect(rga.size).toBe(1);
	});

	it("removes an item", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
		const callback = vi.fn();

		rga.delegate = { entityDidChange: callback };
		remove(rga, "a");

		expect(rga.current).toHaveLength(1);
		expect(callback).toHaveBeenCalledExactlyOnceWith(rga, undefined);
	});

	it("replaces the contents", () => {
		const rga = new RGA([new LWWRegister("1")]);
		const items = [new LWWRegister("2"), new LWWRegister("3")];
		const callback = vi.fn();

		rga.delegate = { entityDidChange: callback };
		rga.current = items;

		expect(rga.current).toMatchInlineSnapshot(`
			[
			  "2",
			  "3",
			]
		`);
		expect(callback).toHaveBeenCalledExactlyOnceWith(rga, undefined);
	});

	it("keeps its rows, positions and revision when assigned the same items in the same order", () => {
		const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
		const before = rga.current;
		const encoded = rga.encode();
		const revision = rga.revision;
		const callback = vi.fn();

		rga.delegate = { entityDidChange: callback };
		rga.current = [...before];

		expect(rga.current).toBe(before);
		expect(rga.encode()).toStrictEqual(encoded);
		expect(rga.revision).toBe(revision);
		expect(callback).not.toHaveBeenCalled();
	});

	it("holds its live items only in the same order", () => {
		const a = new LWWRegister("1", "a");
		const b = new LWWRegister("2", "b");
		const rga = new RGA([a, b]);

		expect(rga.holds([a, b])).toBe(true);
		expect(rga.holds([b, a])).toBe(false);
		expect(rga.holds([a])).toBe(false);
		expect(rga.holds([a, new LWWRegister("2", "b")])).toBe(false);
	});

	it("merges a new item with a live key assigned in the same order", () => {
		const rga = new RGA([new LWWRegister("1", "a", new Time(1, 0, "node"))]);

		rga.current = [new LWWRegister("2", "a", new Time(2, 0, "node"))];

		expect(rga.current.map((item) => item.current)).toStrictEqual(["2"]);
	});

	it("emits an update when an item changes", () => {
		const item = new LWWRegister("1");
		const rga = new RGA([item]);
		const callback = vi.fn();

		rga.delegate = { entityDidChange: callback };
		item.current = "2";

		expect(callback).toHaveBeenCalledExactlyOnceWith(rga, item);
	});

	it("stops observing a removed item", () => {
		const item = new LWWRegister("1", "a");
		const rga = new RGA([item]);
		const callback = vi.fn();

		remove(rga, "a");
		rga.delegate = { entityDidChange: callback };
		item.current = "2";

		expect(item.delegate).toBeUndefined();
		expect(callback).not.toHaveBeenCalled();
	});

	describe("tombstones", () => {
		it("keeps a removed item removed when a replica that still holds it merges", () => {
			const local = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const remote = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);

			remove(local, "a");
			local.merge(remote);

			expect(local.get("a")).toBeUndefined();
			expect(local.current.map((item) => item.key)).toStrictEqual(["b"]);
		});

		it("removes an item locally when the remote removed it", () => {
			const remote = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const local = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const callback = vi.fn();

			remove(remote, "a");
			local.delegate = { entityDidChange: callback };
			local.merge(remote);

			expect(local.current.map((item) => item.key)).toStrictEqual(["b"]);
			expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);
		});

		it("converges whichever order replicas merge in", () => {
			const build = () => new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")]);
			const left = build();
			const right = build();

			remove(left, "a");
			remove(right, "c");
			left.merge(right);
			right.merge(left);

			expect(left.current.map((item) => item.key)).toStrictEqual(["b"]);
			expect(right.current.map((item) => item.key)).toStrictEqual(["b"]);
		});

		it("is idempotent", () => {
			const local = new RGA([new LWWRegister("1", "a")]);
			const remote = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const callback = vi.fn();

			remove(remote, "a");
			local.merge(remote);
			local.delegate = { entityDidChange: callback };
			local.merge(remote);

			expect(local.current.map((item) => item.key)).toStrictEqual(["b"]);
			expect(callback).not.toHaveBeenCalled();
		});

		it("lets a removal win over a concurrent edit", () => {
			const item = new LWWRegister("1", "a");
			const local = new RGA([item]);
			const remote = new RGA([new LWWRegister("1", "a")]);

			remove(remote, "a");
			item.current = "edited";
			local.merge(remote);

			expect(local.get("a")).toBeUndefined();
		});

		it("ignores an item whose removal arrived first", () => {
			const local = new RGA<LWWRegister<string>>();
			const deleted = new RGA([new LWWRegister("1", "a")]);
			const stale = new RGA([new LWWRegister("1", "a")]);

			remove(deleted, "a");
			local.merge(deleted);
			local.merge(stale);

			expect(local.get("a")).toBeUndefined();
			expect(local.current).toHaveLength(0);
		});

		it("notifies when only tombstones grow", () => {
			const local = new RGA([new LWWRegister("2", "b")]);
			const remote = new RGA([new LWWRegister("1", "a")]);
			const callback = vi.fn();

			remove(remote, "a");
			local.delegate = { entityDidChange: callback };
			local.merge(remote);

			expect(local.current.map((item) => item.key)).toStrictEqual(["b"]);
			expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);
		});

		it("detaches an item removed by a merge", () => {
			const item = new LWWRegister("1", "a");
			const local = new RGA([item]);
			const remote = new RGA([new LWWRegister("1", "a")]);
			const callback = vi.fn();

			remove(remote, "a");
			local.merge(remote);
			local.delegate = { entityDidChange: callback };
			item.current = "2";

			expect(item.delegate).toBeUndefined();
			expect(callback).not.toHaveBeenCalled();
		});

		it("ignores a push of a removed key", () => {
			const local = new RGA([new LWWRegister("1", "a")]);
			const callback = vi.fn();
			const again = new LWWRegister("2", "a");

			remove(local, "a");
			local.delegate = { entityDidChange: callback };
			push(local, again);

			expect(local.get("a")).toBeUndefined();
			expect(again.delegate).toBeUndefined();
			expect(callback).not.toHaveBeenCalled();
		});

		it("tombstones items dropped by assigning current", () => {
			const local = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const remote = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);

			local.current = [new LWWRegister("2", "b"), new LWWRegister("3", "c")];
			local.merge(remote);

			expect(local.current.map((item) => item.key)).toStrictEqual(["b", "c"]);
		});

		it("skips removed keys when decoded", () => {
			const encoded = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "list").encode();
			const removed = { ...encoded, metadata: { ...encoded.metadata, tombstones: ["a"] } };
			const local = RGA.decode(removed, new Codec());

			expect(local.current.map((item) => item.key)).toStrictEqual(["b"]);
		});
	});

	describe("iteration", () => {
		const setupList = () =>
			new RGA([new LWWRegister("a", "a"), new LWWRegister("b", "b"), new LWWRegister("c", "c")], "list");

		it("spreads into an array", () => {
			const list = setupList();

			expect([...list]).toStrictEqual(list.current);
		});

		it("iterates a snapshot when the list changes during iteration", () => {
			const list = setupList();
			const visited: string[] = [];

			for (const item of list) {
				visited.push(item.key);

				if (item.key === "a") {
					remove(list, "b");
					push(list, new LWWRegister("d", "d"));
				}
			}

			expect(visited).toStrictEqual(["a", "b", "c"]);
		});
	});

	describe("encoded tombstones", () => {
		it("lists keys removed by removal, merge and assignment", () => {
			const list = new RGA<Entity>(
				[new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")],
				"list",
			);

			remove(list, "a");

			const remote = fork(list);

			remove(remote, "b");
			list.merge(remote);
			list.current = [];

			expect([...tombstones(list)]).toStrictEqual(["a", "b", "c"]);
		});
	});

	describe("merge", () => {
		it("notifies when an empty rga receives merged items", () => {
			const local = new RGA<LWWRegister<string>>();
			const item = new LWWRegister("1", "a");
			const callback = vi.fn();

			local.delegate = { entityDidChange: callback };
			expect(local.merge(new RGA([item]))).toBe(local);

			expect(local.get("a")).toBe(item);
			expect(local.revision).toBe(1);
			expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);

			item.current = "2";

			expect(item.delegate).toBe(local);
			expect(callback).toHaveBeenLastCalledWith(local, item);
		});

		it("keeps both replicas' edits when each changed a different field of the same item", () => {
			let time = 1000;

			vi.spyOn(Date, "now").mockImplementation(() => time);

			const title = new LWWRegister("Title", "title");
			const note = new LWWRegister("Note", "note");

			const remoteTitle = new LWWRegister("Title", "title");
			const remoteNote = new LWWRegister("Note", "note");

			const local = new RGA([new LWWMap({ title, note }, "item-1")], "tickets");

			const remote = new RGA([new LWWMap({ title: remoteTitle, note: remoteNote }, "item-1")], "tickets");

			time = 2000;
			remoteNote.current = "Remote note";

			time = 3000;
			title.current = "Local title";

			local.merge(remote);

			expect(title.current).toBe("Local title");
			expect(note.current).toBe("Remote note");
			expect(local.current).toHaveLength(1);
		});

		it("appends unseen items and emits once", () => {
			const original = new LWWRegister("1", "a");
			const local = new RGA([original]);
			const callback = vi.fn();

			local.delegate = { entityDidChange: callback };
			local.merge(new RGA([new LWWRegister("2", "b"), new LWWRegister("3", "c")]));

			expect(local.get("a")).toBe(original);

			expect(local.current).toMatchInlineSnapshot(`
				[
				  "2",
				  "3",
				  "1",
				]
			`);
			expect(local.get("b")?.current).toBe("2");
			expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);
		});

		it("does not adopt an incoming item whose key already exists", () => {
			const existing = new LWWRegister("1", "a");
			const incoming = new LWWRegister("2", "a");
			const local = new RGA([existing]);
			const remote = new RGA([incoming]);

			local.merge(remote);

			expect(local.get("a")).toBe(existing);
			expect(incoming.delegate).toBe(remote);
		});

		it("takes the newest position for a shared key and keeps local-only rows", () => {
			const first = new LWWRegister("first", "a");
			const kept = new LWWRegister("kept", "b");
			const local = new RGA([first, kept]);

			local.merge(new RGA([new LWWRegister("added", "c"), new LWWRegister("updated", "a")]));

			expect(local.current.map((item) => item.current)).toStrictEqual(["added", "updated", "kept"]);
			expect(local.get("a")).toBe(first);
			expect(local.get("b")).toBe(kept);
		});

		it("does not notify when incoming items are empty", () => {
			const local = new RGA([new LWWRegister("local", "a")]);
			const callback = vi.fn();

			const { revision } = local;

			local.delegate = { entityDidChange: callback };

			local.merge(new RGA<LWWRegister<string>>());
			expect(local.revision).toBe(revision);
			expect(callback).not.toHaveBeenCalled();
		});

		it("keeps the local value of a stale item but notifies for its new position", () => {
			const older = new LWWRegister("old", "a");
			const local = new RGA([new LWWRegister("local", "a")]);
			const callback = vi.fn();

			local.delegate = { entityDidChange: callback };

			local.merge(new RGA([older]));
			expect(local.current.map((item) => item.current)).toStrictEqual(["local"]);
			expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);
		});

		describe("order convergence", () => {
			const keys = (rga: RGA<Entity>): string[] => rga.current.map((item) => item.key);
			const create = (): RGA<Entity> =>
				new RGA<Entity>([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")], "items");

			it("converges concurrent moves of one item to a single place", () => {
				const left = create();

				push(left, new LWWRegister("4", "d"));

				const right = fork(left);

				move(left, "a", "c");
				move(right, "a", "d");
				sync(left, right);

				expect(keys(left)).toStrictEqual(["b", "c", "d", "a"]);
				expect(keys(right)).toStrictEqual(["b", "c", "d", "a"]);
			});

			it("puts the later of two concurrent pushes first", () => {
				const left = create();
				const right = fork(left);

				push(left, new LWWRegister("4", "d"));
				push(right, new LWWRegister("5", "e"));
				sync(left, right);

				expect(keys(left)).toStrictEqual(["a", "b", "c", "e", "d"]);
				expect(keys(right)).toStrictEqual(["a", "b", "c", "e", "d"]);
			});

			it("keeps a replica's run together", () => {
				const left = create();
				const right = fork(left);

				push(left, new LWWRegister("4", "d"));
				push(left, new LWWRegister("5", "e"));
				push(right, new LWWRegister("6", "f"));
				sync(left, right);

				expect(keys(left)).toStrictEqual(keys(right));
				expect(keys(left).indexOf("e")).toBe(keys(left).indexOf("d") + 1);
			});

			it("applies a move and a concurrent edit", () => {
				const left = create();
				const right = fork(left);

				const item = right.get("a");

				move(left, "a", "c");

				if (item instanceof LWWRegister) item.current = "edited";

				sync(left, right);

				expect(keys(left)).toStrictEqual(["b", "c", "a"]);
				expect(keys(right)).toStrictEqual(["b", "c", "a"]);
				expect(left.get("a")?.current).toBe("edited");
				expect(right.get("a")?.current).toBe("edited");
			});

			it("lets a removal win over a concurrent move", () => {
				const left = create();
				const right = fork(left);

				move(left, "a", "c");
				remove(right, "a");
				sync(left, right);

				expect(keys(left)).toStrictEqual(["b", "c"]);
				expect(keys(right)).toStrictEqual(["b", "c"]);
			});

			it("lands an insert anchored on a removed row where its position is", () => {
				const left = create();
				const right = fork(left);

				insertAfter(left, new LWWRegister("4", "d"), "b");
				remove(right, "b");
				sync(left, right);

				expect(keys(left)).toStrictEqual(["a", "d", "c"]);
				expect(keys(right)).toStrictEqual(["a", "d", "c"]);
			});

			it("lands an insert anchored on a moved row where its position is", () => {
				const left = create();
				const right = fork(left);

				insertAfter(left, new LWWRegister("4", "d"), "a");
				move(right, "a", "c");
				sync(left, right);

				expect(keys(left)).toStrictEqual(["d", "b", "c", "a"]);
				expect(keys(right)).toStrictEqual(["d", "b", "c", "a"]);
			});

			it("converges independent lists that share keys", () => {
				const left = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items");
				const right = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")], "items");

				sync(left, right);

				expect(left.size).toBe(2);
				expect(right.size).toBe(2);
				expect(keys(left)).toStrictEqual(keys(right));
			});

			it("keeps a locally removed key removed when a newer position arrives", () => {
				const left = create();
				const right = fork(left);
				const callback = vi.fn();

				remove(left, "a");
				move(right, "a", "c");
				left.delegate = { entityDidChange: callback };
				left.merge(fork(right));

				expect(keys(left)).toStrictEqual(["b", "c"]);
				expect(callback).toHaveBeenCalledOnce();

				left.merge(fork(right));

				expect(keys(left)).toStrictEqual(["b", "c"]);
				expect(callback).toHaveBeenCalledOnce();
			});

			it("notifies once for an order-only merge and not for an identical one", () => {
				const local = create();
				const remote = fork(local);
				const callback = vi.fn();

				move(remote, "a", "c");
				local.delegate = { entityDidChange: callback };
				local.merge(fork(remote));

				expect(keys(local)).toStrictEqual(["b", "c", "a"]);
				expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);

				local.merge(fork(remote));

				expect(callback).toHaveBeenCalledOnce();
			});

			it("notifies when it accepts new positions that leave the order unchanged", () => {
				const local = create();
				const remote = fork(local);
				const callback = vi.fn();

				move(remote, "a", "c");
				move(remote, "a");
				local.delegate = { entityDidChange: callback };
				local.merge(fork(remote));

				expect(keys(local)).toStrictEqual(["a", "b", "c"]);
				expect(positionsOf(local)).toHaveLength(positionsOf(remote).length);
				expect(callback).toHaveBeenCalledExactlyOnceWith(local, undefined);

				local.merge(fork(remote));

				expect(callback).toHaveBeenCalledOnce();
			});

			it("does not mint timestamps", () => {
				const left = create();
				const right = fork(left);

				move(left, "a", "c");
				push(right, new LWWRegister("4", "d"));

				const now = vi.spyOn(Time, "now");

				sync(left, right);

				expect(now).not.toHaveBeenCalled();
			});

			it("returns the same rows after merging an identical fork", () => {
				const local = create();
				const before = local.current;

				local.merge(fork(local));

				expect(local.current).toBe(before);
			});

			it("converges three replicas whichever order they merge in", () => {
				const orders = [
					[0, 1, 2],
					[2, 0, 1],
					[1, 2, 0],
				];
				const results: string[][] = [];

				for (const order of orders) {
					const base = create();
					const replicas = [fork(base), fork(base), fork(base)];

					push(replicas[0], new LWWRegister("4", "d"));
					move(replicas[1], "a", "c");
					remove(replicas[2], "b");

					const [first, second, third] = order.map((index) => replicas[index]);

					first.merge(fork(second));
					second.merge(fork(third));
					first.merge(fork(third));
					first.merge(fork(second));
					second.merge(fork(first));
					third.merge(fork(first));

					expect(keys(second)).toStrictEqual(keys(first));
					expect(keys(third)).toStrictEqual(keys(first));
					results.push(keys(first));
				}

				expect(results[1]).toStrictEqual(results[0]);
				expect(results[2]).toStrictEqual(results[0]);
			});

			it("converges under random operations", () => {
				const random = seeded(1);
				const pick = (count: number): number => Math.floor(random() * count);
				const base = create();
				const replicas = [fork(base), fork(base), fork(base)];
				let next = 0;

				for (let step = 0; step < 200; step++) {
					const replica = replicas[pick(replicas.length)];
					const live = keys(replica);
					const anchor = live[pick(live.length)];
					const operation = pick(5);

					if (operation === 0) {
						next++;
						push(replica, new LWWRegister("v", `n${next}`));
					} else if (operation === 1) {
						next++;
						insertAfter(replica, new LWWRegister("v", `n${next}`), anchor);
					} else if (operation === 2 && anchor !== undefined) {
						move(replica, anchor, live[pick(live.length)]);
					} else if (operation === 3 && anchor !== undefined) {
						remove(replica, anchor);
					} else if (operation === 4) {
						const wanted = replica.current.filter(() => random() < 0.9);

						next++;
						wanted.splice(pick(wanted.length + 1), 0, new LWWRegister("v", `n${next}`));
						replica.current = wanted;
					}

					if (step % 10 === 9) {
						const left = pick(replicas.length);
						const right = (left + 1 + pick(replicas.length - 1)) % replicas.length;

						sync(replicas[left], replicas[right]);
					}
				}

				sync(replicas[0], replicas[1]);
				sync(replicas[1], replicas[2]);
				sync(replicas[0], replicas[1]);

				expect(keys(replicas[1])).toStrictEqual(keys(replicas[0]));
				expect(keys(replicas[2])).toStrictEqual(keys(replicas[0]));
			});

			it("converges replicas with their own ids and skewed clocks", () => {
				const skews = [0, -5000, 7000];

				for (const seed of [1, 2, 3, 4, 5]) {
					const random = seeded(seed);
					const pick = (count: number): number => Math.floor(random() * count);
					const clocks = skews.map((skew, index) => ({
						skew,
						time: 0,
						counter: 0,
						replicaId: `0000000${index}-0000-4000-8000-00000000000${index}`,
					}));
					let active = 0;
					let wall = 1_800_000_000_000;

					vi.spyOn(Time, "now").mockImplementation(() => {
						const clock = clocks[active];
						const physical = wall + clock.skew;

						if (physical > clock.time) {
							clock.time = physical;
							clock.counter = 0;
						} else {
							clock.counter++;
						}

						return new Time(clock.time, clock.counter, clock.replicaId);
					});
					vi.spyOn(Time, "receive").mockImplementation((remote) => {
						const clock = clocks[active];
						const time = remote.getTime();
						const counter = remote.getCounter();

						if (time > clock.time || (time === clock.time && counter > clock.counter)) {
							clock.time = time;
							clock.counter = counter;
						}
					});

					const enter = (index: number): void => {
						active = index;
					};
					const base = create();
					const replicas = [base];

					for (const index of [1, 2]) {
						enter(index);
						replicas.push(fork(base));
					}

					let next = 0;

					const syncBetween = (left: number, right: number): void => {
						enter(left);
						replicas[left].merge(fork(replicas[right]));
						enter(right);
						replicas[right].merge(fork(replicas[left]));
					};

					for (let step = 0; step < 150; step++) {
						if (random() < 0.3) wall += pick(3);

						const index = pick(replicas.length);
						const replica = replicas[index];

						enter(index);

						const live = keys(replica);
						const anchor = live[pick(live.length)];
						const operation = pick(5);

						if (operation === 0) {
							next++;
							push(replica, new LWWRegister("v", `n${next}`));
						} else if (operation === 1) {
							next++;
							insertAfter(replica, new LWWRegister("v", `n${next}`), anchor);
						} else if (operation === 2 && anchor !== undefined) {
							move(replica, anchor, live[pick(live.length)]);
						} else if (operation === 3 && anchor !== undefined) {
							remove(replica, anchor);
						} else if (operation === 4) {
							const wanted = replica.current.filter(() => random() < 0.9);
							const first = pick(wanted.length);
							const second = pick(wanted.length);

							[wanted[first], wanted[second]] = [wanted[second], wanted[first]];
							next++;
							wanted.splice(pick(wanted.length + 1), 0, new LWWRegister("v", `n${next}`));
							replica.current = wanted;
						}

						if (step % 7 === 6) {
							const left = pick(replicas.length);

							syncBetween(left, (left + 1 + pick(replicas.length - 1)) % replicas.length);
						}
					}

					for (let round = 0; round < 3; round++) {
						syncBetween(0, 1);
						syncBetween(1, 2);
						syncBetween(0, 2);
					}

					for (const replica of replicas) {
						const order = keys(replica);

						expect(order).toStrictEqual(keys(replicas[0]));
						expect(new Set(order).size).toBe(order.length);
						expect(order.some((key) => tombstones(replica).has(key))).toBe(false);
						expect(replica.encode().metadata).toStrictEqual(replicas[0].encode().metadata);
					}

					vi.restoreAllMocks();
				}
			});
		});
	});

	describe("current", () => {
		const keys = (list: RGA<LWWRegister<string>>) => list.current.map((item) => item.key);

		it("returns the same rows until membership changes", () => {
			const list = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);

			expect(list.current).toBe(list.current);
		});

		it("returns new rows after a push, removal or reposition", () => {
			const list = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			let previous = list.current;

			push(list, new LWWRegister("3", "c"));
			expect(list.current).not.toBe(previous);
			expect(keys(list)).toStrictEqual(["a", "b", "c"]);

			previous = list.current;
			remove(list, "a");
			expect(list.current).not.toBe(previous);
			expect(keys(list)).toStrictEqual(["b", "c"]);

			previous = list.current;
			list.current = [new LWWRegister("4", "d")];
			expect(list.current).not.toBe(previous);
			expect(keys(list)).toStrictEqual(["d"]);
		});

		it("returns new rows after a merge that adds or removes", () => {
			const local = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const remote = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")]);
			const previous = local.current;

			remove(remote, "a");
			local.merge(remote);

			expect(local.current).not.toBe(previous);
			expect(keys(local)).toStrictEqual(["b", "c"]);
		});

		it("rejects mutating its rows in place", () => {
			const list = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);

			expect(Object.isFrozen(list.current)).toBe(true);
			expect(() =>
				list.set((rows) => {
					rows.push(rows[0]);

					return rows;
				}),
			).toThrow(TypeError);
			expect(keys(list)).toStrictEqual(["a", "b"]);
		});

		it("reorders from a fresh array an updater returns", () => {
			const list = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);

			list.set(([first, ...rest]) => [...rest, first]);

			expect(keys(list)).toStrictEqual(["b", "a"]);
		});

		it("keeps its rows when an item changes", () => {
			const list = new RGA([new LWWRegister("1", "a")]);
			const rows = list.current;
			const [first] = rows;

			LWWRegister.assert(first);
			first.current = "changed";

			expect(list.current).toBe(rows);
		});
	});

	describe("derive", () => {
		it("does not share tombstones with the source list", () => {
			const list = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")], "list");

			remove(list, "c");

			const copy = list.derive((item) => new LWWRegister(item.current, item.key));

			remove(copy, "a");
			remove(list, "b");

			expect(tombstones(list)).toStrictEqual(new Set(["c", "b"]));
			expect(tombstones(copy)).toStrictEqual(new Set(["c", "a"]));
		});
	});

	describe("order", () => {
		const keys = (rga: RGA<LWWRegister<string>>): string[] => rga.current.map((item) => item.key);
		const create = (): RGA<LWWRegister<string>> =>
			new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b"), new LWWRegister("3", "c")]);

		it("moves an item after another and keeps the item", () => {
			const first = new LWWRegister("1", "a");
			const rga = new RGA([first, new LWWRegister("2", "b"), new LWWRegister("3", "c")]);
			const callback = vi.fn();

			rga.delegate = { entityDidChange: callback };
			move(rga, "a", "c");

			expect(keys(rga)).toStrictEqual(["b", "c", "a"]);
			expect(rga.get("a")).toBe(first);
			expect(callback).toHaveBeenCalledExactlyOnceWith(rga, undefined);
		});

		it("moves an item to the front", () => {
			const rga = create();

			move(rga, "c");

			expect(keys(rga)).toStrictEqual(["c", "a", "b"]);
		});

		it("inserts an item after an anchor", () => {
			const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const callback = vi.fn();

			rga.delegate = { entityDidChange: callback };
			insertAfter(rga, new LWWRegister("4", "d"), "a");

			expect(keys(rga)).toStrictEqual(["a", "d", "b"]);
			expect(callback).toHaveBeenCalledOnce();
		});

		it("inserts an item first when no anchor is given", () => {
			const rga = new RGA([new LWWRegister("1", "a"), new LWWRegister("2", "b")]);
			const callback = vi.fn();

			rga.delegate = { entityDidChange: callback };
			insertAfter(rga, new LWWRegister("4", "d"));

			expect(keys(rga)).toStrictEqual(["d", "a", "b"]);
			expect(callback).toHaveBeenCalledOnce();
		});

		it("keeps the order and the existing item when inserting a live key", () => {
			const first = new LWWRegister("1", "a");
			const rga = new RGA([first, new LWWRegister("2", "b")]);
			const callback = vi.fn();

			rga.delegate = { entityDidChange: callback };
			insertAfter(rga, new LWWRegister("1", "a"), "b");
			insertAfter(rga, new LWWRegister("1", "a"));

			expect(keys(rga)).toStrictEqual(["a", "b"]);
			expect(rga.get("a")).toBe(first);
			expect(callback).not.toHaveBeenCalledWith(rga, undefined);
		});

		it("does not bring back a removed key by inserting it", () => {
			const rga = create();
			const callback = vi.fn();

			remove(rga, "b");
			rga.delegate = { entityDidChange: callback };
			insertAfter(rga, new LWWRegister("2", "b"), "a");

			expect(keys(rga)).toStrictEqual(["a", "c"]);
			expect(callback).not.toHaveBeenCalled();
		});

		it("inserts after an anchor next to a removed item", () => {
			const rga = create();

			remove(rga, "b");
			insertAfter(rga, new LWWRegister("4", "d"), "a");

			expect(keys(rga)).toStrictEqual(["a", "d", "c"]);
		});

		describe("assigning current", () => {
			const rowsOf = (...ids: string[]) => ids.map((id) => new LWWRegister(id, id));

			it("moves only the dragged item", () => {
				const rows = rowsOf("a", "b", "c", "d");
				const rga = new RGA(rows, "items");
				const callback = vi.fn();

				rga.delegate = { entityDidChange: callback };
				rga.current = [rows[1], rows[2], rows[0], rows[3]];

				expect(keys(rga)).toStrictEqual(["b", "c", "a", "d"]);
				expect(positionsOf(rga)).toHaveLength(5);
				expect(callback).toHaveBeenCalledOnce();
			});

			it("adds no position and does not notify for the current order", () => {
				const rows = rowsOf("a", "b", "c");
				const rga = new RGA(rows);
				const callback = vi.fn();

				rga.delegate = { entityDidChange: callback };
				rga.current = rows;
				rga.current = rows;

				expect(positionsOf(rga)).toHaveLength(3);
				expect(callback).not.toHaveBeenCalled();
			});

			it("inserts a new item in the middle with one position", () => {
				const [a, b, x] = rowsOf("a", "b", "x");
				const rga = new RGA([a, b]);

				rga.current = [a, x, b];

				expect(keys(rga)).toStrictEqual(["a", "x", "b"]);
				expect(positionsOf(rga)).toHaveLength(3);
			});

			it("tombstones an absent item", () => {
				const [a, b, c] = rowsOf("a", "b", "c");
				const rga = new RGA([a, b, c]);
				const callback = vi.fn();

				rga.delegate = { entityDidChange: callback };
				rga.current = [a, c];

				expect(keys(rga)).toStrictEqual(["a", "c"]);
				expect(tombstones(rga).has("b")).toBe(true);
				expect(callback).toHaveBeenCalledOnce();
			});

			it("reverses a list", () => {
				const [a, b, c] = rowsOf("a", "b", "c");
				const rga = new RGA([a, b, c]);

				rga.current = [c, b, a];

				expect(keys(rga)).toStrictEqual(["c", "b", "a"]);
				expect(positionsOf(rga)).toHaveLength(5);
			});

			it("ignores a key seen earlier", () => {
				const [a, b] = rowsOf("a", "b");
				const rga = new RGA([a, b]);

				rga.current = [a, b, a];

				expect(keys(rga)).toStrictEqual(["a", "b"]);
			});

			it("ignores a tombstoned key", () => {
				const [a, b, c] = rowsOf("a", "b", "c");
				const rga = new RGA([a, b, c]);

				remove(rga, "b");
				rga.current = [c, b, a];

				expect(keys(rga)).toStrictEqual(["c", "a"]);
				expect(rga.get("b")).toBeUndefined();
			});

			it("merges a different object under a live key into the live row", () => {
				const [a, b] = rowsOf("a", "b");
				const rga = new RGA([a, b]);
				const newer = new LWWRegister("newer", "a");

				newer.current = "newest";
				rga.current = [b, newer];

				expect(rga.get("a")).toBe(a);
				expect(a.current).toBe("newest");
				expect(keys(rga)).toStrictEqual(["b", "a"]);
			});

			it("reports a merged row and an order change separately", () => {
				const stale = new LWWRegister("old", "a");
				const [a, b, c] = rowsOf("a", "b", "c");
				const rga = new RGA([a, b, c]);
				const callback = vi.fn();
				const newer = new LWWRegister("newest", "a");

				rga.delegate = { entityDidChange: callback };
				rga.current = [b, c, newer];

				expect(a.current).toBe("newest");
				expect(keys(rga)).toStrictEqual(["b", "c", "a"]);
				expect(callback).toHaveBeenCalledTimes(2);
				expect(callback).toHaveBeenCalledWith(rga, a);
				expect(callback.mock.calls.filter(([, child]) => child === undefined)).toHaveLength(1);
				expect(stale.current).toBe("old");
			});

			it("reports only the row when only a merged row changes", () => {
				const [a, b] = rowsOf("a", "b");
				const rga = new RGA([a, b]);
				const callback = vi.fn();
				const newer = new LWWRegister("newest", "a");

				rga.delegate = { entityDidChange: callback };
				rga.current = [newer, b];

				expect(a.current).toBe("newest");
				expect(callback).toHaveBeenCalledExactlyOnceWith(rga, a);
			});

			it("does not notify when a merged row does not change", () => {
				const stale = new LWWRegister("old", "a");
				const [a, b] = rowsOf("a", "b");
				const rga = new RGA([a, b]);
				const callback = vi.fn();

				rga.delegate = { entityDidChange: callback };
				rga.current = [stale, b];

				expect(a.current).toBe("a");
				expect(callback).not.toHaveBeenCalled();
			});

			it("keeps observing a merged row", () => {
				const [a, b] = rowsOf("a", "b");
				const rga = new RGA([a, b]);
				const callback = vi.fn();

				rga.current = [new LWWRegister("newest", "a"), b];
				rga.delegate = { entityDidChange: callback };
				a.current = "again";

				expect(a.delegate).toBe(rga);
				expect(callback).toHaveBeenCalledExactlyOnceWith(rga, a);
			});

			it("combines a removal with a move", () => {
				const [a, b, c, d, e] = rowsOf("a", "b", "c", "d", "e");
				const rga = new RGA([a, b, c, d, e]);

				rga.current = [e, a, c];

				expect(keys(rga)).toStrictEqual(["e", "a", "c"]);
				expect(tombstones(rga).has("b")).toBe(true);
				expect(tombstones(rga).has("d")).toBe(true);
			});

			it("ignores moving the first row to the front", () => {
				const rows = rowsOf("a", "b", "c");
				const rga = new RGA(rows);
				const callback = vi.fn();

				rga.delegate = { entityDidChange: callback };
				rga.current = [rows[0], rows[1], rows[2]];

				expect(positionsOf(rga)).toHaveLength(3);
				expect(callback).not.toHaveBeenCalled();
			});

			it("places a new row beside a moved row", () => {
				const [a, b, c, x] = rowsOf("a", "b", "c", "x");
				const rga = new RGA([a, b, c]);

				rga.current = [c, x, a, b];

				expect(keys(rga)).toStrictEqual(["c", "x", "a", "b"]);
			});

			it("reaches any wanted arrangement", () => {
				const random = seeded(7);
				const rga = new RGA(rowsOf("a", "b", "c", "d", "e", "f"));
				let next = 0;

				for (let round = 0; round < 50; round++) {
					const wanted = rga.current.filter(() => random() < 0.7);

					while (random() < 0.5) {
						next++;
						wanted.splice(Math.floor(random() * (wanted.length + 1)), 0, new LWWRegister("v", `n${next}`));
					}

					for (let index = wanted.length - 1; index > 0; index--) {
						const other = Math.floor(random() * (index + 1));

						[wanted[index], wanted[other]] = [wanted[other], wanted[index]];
					}

					const expected = wanted.map((item) => item.key);

					rga.current = wanted;

					expect(keys(rga)).toStrictEqual(expected);
				}
			});

			it("converges concurrent arrangements", () => {
				const left = fork(create());
				const right = fork(left);
				const [a, b, c] = left.current;
				const [rightA, rightB, rightC] = right.current;

				left.current = [b, c, a];
				right.current = [rightC, rightA, rightB];
				sync(left, right);

				expect(right.current.map((item) => item.key)).toStrictEqual(left.current.map((item) => item.key));
			});
		});

		it("bubbles changes of a moved item", () => {
			const first = new LWWRegister("1", "a");
			const rga = new RGA([first, new LWWRegister("2", "b"), new LWWRegister("3", "c")]);
			const callback = vi.fn();

			move(rga, "a", "c");
			rga.delegate = { entityDidChange: callback };
			first.current = "changed";

			expect(callback).toHaveBeenCalledWith(rga, first);
		});
	});

	describe("position order", () => {
		interface Listed {
			key: string;
			at: string;
			after?: string;
		}

		const stamp = (time: number, replica: string) => new Time(time, 0, replica).toString();
		const decode = (listed: Listed[]) => {
			const positions: Record<string, EncodedPosition> = {};

			for (const { at, ...position } of listed) positions[at] = position;

			const keys = new Set(listed.map(({ key }) => key));
			const data = [...keys].map((key) => new LWWRegister(key, key).encode());
			const encoded = { key: "items", data, metadata: { kind: "RGA", tombstones: [], positions } };

			return RGA.decode(encoded, new Codec());
		};

		it("orders the paper's Figure 18 whichever order the positions are listed in", () => {
			const i = { at: stamp(0, "1"), key: "I" };
			const n = { at: stamp(10, "1"), after: i.at, key: "N" };
			const a = { at: stamp(20, "2"), after: n.at, key: "A" };
			const i2 = { at: stamp(30, "3"), after: n.at, key: "I2" };
			const r = { at: stamp(31, "3"), after: n.at, key: "R" };
			const apostrophe = { at: stamp(40, "2"), key: "'" };
			const l = { at: stamp(40, "3"), key: "L" };

			for (const listed of [
				[i, n, a, i2, r, apostrophe, l],
				[l, i, apostrophe, n, r, i2, a],
			]) {
				expect(decode(listed).current.map((item) => item.key)).toStrictEqual(["L", "'", "I", "N", "R", "I2", "A"]);
			}
		});

		it("shows a key at its newest position whichever order its positions are listed in", () => {
			const newer = { at: stamp(5, "1"), key: "a" };
			const older = { at: stamp(2, "1"), key: "a" };
			const between = { at: stamp(3, "1"), key: "b" };

			expect(decode([newer, between, older]).current.map((item) => item.key)).toStrictEqual(["a", "b"]);
			expect(decode([older, between, newer]).current.map((item) => item.key)).toStrictEqual(["a", "b"]);
		});
	});
});
