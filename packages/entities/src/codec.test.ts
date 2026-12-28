import { describe, expect, it } from "vitest";

import { Codec } from "./codec";
import { EntityKindUnknownError } from "./errors/entity-kind-unknown-error";
import { GMap } from "./kinds/g-map";
import { LWWRegister } from "./kinds/lww-register";
import { RGA } from "./kinds/rga";

describe("Codec", () => {
	const codec = new Codec();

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

	it.each([
		[{ key: "k", data: "a", metadata: { kind: "LWWRegister" } }, "Encoded LWWRegister is malformed."],
		[{ key: "k", data: "a", metadata: { kind: "LWWRegister", timestamp: 1 } }, "Encoded LWWRegister is malformed."],
		[{ key: "k", data: null, metadata: { kind: "GMap" } }, "Encoded GMap is malformed."],
		[{ key: "k", data: [], metadata: { kind: "GMap" } }, "Encoded GMap is malformed."],
		[{ key: "k", data: 5, metadata: { kind: "RGA", tombstones: [], positions: {} } }, "Encoded RGA is malformed."],
		[{ key: "k", data: [], metadata: { kind: "RGA", tombstones: [], positions: [] } }, "Encoded RGA is malformed."],
		[{ key: "k", data: { name: 1 }, metadata: { kind: "GMap" } }, "Encoded entity is malformed."],
		[
			{ key: "k", data: [null], metadata: { kind: "RGA", tombstones: [], positions: {} } },
			"Encoded entity is malformed.",
		],
	])("throws for malformed data or metadata %o", (value, message) => {
		expect(() => codec.decode(value)).toThrow(message);
	});

	it("throws for an unknown kind, inherited names included", () => {
		const decode = () => codec.decode({ key: "k", data: null, metadata: { kind: "toString" } });

		expect(decode).toThrow(EntityKindUnknownError);
		expect(decode).toThrow('Unknown entity kind "toString". Expected one of LWWRegister, GMap, RGA.');
	});
});
