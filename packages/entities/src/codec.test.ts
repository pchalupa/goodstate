import { describe, expect, it } from "vitest";

import { Codec } from "./codec";
import { EncodedEntityMalformedError } from "./errors/encoded-entity-malformed-error";
import { EntityKindUnknownError } from "./errors/entity-kind-unknown-error";
import { GMap } from "./kinds/g-map";
import { LWWRegister } from "./kinds/lww-register";
import { RGA } from "./kinds/rga";

describe("Codec", () => {
	const codec = new Codec();

	it("round-trips a register with its key, value and timestamp", () => {
		const register = new LWWRegister("value", "title");
		const decoded = codec.decode(codec.encode(register));

		expect(decoded).toBeInstanceOf(LWWRegister);
		expect(decoded.encode()).toStrictEqual(register.encode());
	});

	it("round-trips a list with removed keys and keeps them removed", () => {
		const list = new RGA([new LWWRegister("a", "1"), new LWWRegister("b", "2")], "list");

		list.current = list.current.filter((item) => item.key !== "1");

		const decoded = codec.decode(JSON.parse(JSON.stringify(codec.encode(list))));

		expect(decoded.encode()).toStrictEqual(list.encode());

		RGA.assert(decoded);

		decoded.merge(new RGA([new LWWRegister("a", "1")], "list"));

		expect(decoded.get("1")).toBeUndefined();
	});

	it("round-trips a map holding a list of maps", () => {
		const items = new RGA(
			[
				new GMap({ title: new LWWRegister("First", "title") }, "item-1"),
				new GMap({ title: new LWWRegister("Second", "title") }, "item-2"),
			],
			"items",
		);
		const board = new GMap({ items }, "board");
		const decoded = codec.decode(codec.encode(board));

		expect(decoded).toBeInstanceOf(GMap);
		expect(decoded.encode()).toStrictEqual(board.encode());
	});

	it("throws for an invalid entry", () => {
		expect(() => codec.decode({ key: "k", data: null })).toThrow(EncodedEntityMalformedError);
	});

	it.each([
		[{ key: "k", data: "a", metadata: { kind: "LWWRegister" } }, "Encoded LWWRegister is malformed."],
		[{ key: "k", data: "a", metadata: { kind: "LWWRegister", timestamp: 1 } }, "Encoded LWWRegister is malformed."],
		[{ key: "k", data: null, metadata: { kind: "GMap" } }, "Encoded GMap is malformed."],
		[{ key: "k", data: [], metadata: { kind: "GMap" } }, "Encoded GMap is malformed."],
		[{ key: "k", data: 5, metadata: { kind: "RGA", tombstones: [], positions: {} } }, "Encoded RGA is malformed."],
		[{ key: "k", data: [], metadata: { kind: "RGA" } }, "Encoded RGA is malformed."],
		[{ key: "k", data: [], metadata: { kind: "RGA", tombstones: [], positions: [] } }, "Encoded RGA is malformed."],
		[{ key: "k", data: [], metadata: { kind: "RGA", tombstones: {}, positions: {} } }, "Encoded RGA is malformed."],
		[
			{ key: "k", data: [], metadata: { kind: "RGA", tombstones: [], positions: { a: { key: 1 } } } },
			"Encoded RGA is malformed.",
		],
		[{ key: "k", data: { name: 1 }, metadata: { kind: "GMap" } }, "Encoded entity is malformed."],
		[
			{ key: "k", data: [null], metadata: { kind: "RGA", tombstones: [], positions: {} } },
			"Encoded entity is malformed.",
		],
	])("throws for malformed data or metadata %o", (value, message) => {
		expect(() => codec.decode(value)).toThrow(message);
	});

	it.each(["toString", "Missing"])("throws for the unknown kind %s", (kind) => {
		expect(() => codec.decode({ key: "k", data: null, metadata: { kind } })).toThrow(
			new EntityKindUnknownError(kind, ["LWWRegister", "GMap", "RGA"]),
		);
	});
});
