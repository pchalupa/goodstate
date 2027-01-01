import { describe, expect, it } from "vitest";

import { createBoard } from "../../../tests/board";
import { apply, read } from "../../../tests/patch";
import { OperationInvalidError } from "../../errors/operation-invalid-error";

const tickets = "/boards/0/tickets";
const labels = "/boards/0/tickets/0/labels";
const uuid = expect.stringMatching(/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/);
const polluted: unknown = JSON.parse('{"__proto__":{}}');

describe("AddOperation", () => {
	it("appends an element at -, fills its id and defaults, and returns it", () => {
		const store = createBoard();
		const [applied] = apply(store, [{ op: "add", path: `${tickets}/-`, value: { title: "New" } }]);

		expect(applied).toStrictEqual({
			op: "add",
			path: `${tickets}/2`,
			value: {
				id: uuid,
				title: "New",
				status: "todo",
				estimate: 0,
				labels: [],
				comments: [],
				owner: { name: "", passkeys: [] },
			},
		});
		expect(applied).toHaveProperty("value", read(store, `${tickets}/2`));
	});

	it("inserts before the element at an index, and appends at the length", () => {
		const store = createBoard();

		expect(
			apply(store, [
				{ op: "add", path: `${labels}/1`, value: "x" },
				{ op: "add", path: `${labels}/3`, value: "y" },
			]),
		).toStrictEqual([
			{ op: "add", path: `${labels}/1`, value: "x" },
			{ op: "add", path: `${labels}/3`, value: "y" },
		]);
		expect(read(store, labels)).toStrictEqual(["bug", "x", "ui", "y"]);
	});

	it("adds a row to an array whose rows have no id", () => {
		const store = createBoard();
		const passkeys = `${tickets}/0/owner/passkeys`;

		expect(apply(store, [{ op: "add", path: `${passkeys}/-`, value: { credentialId: "k3" } }])).toStrictEqual([
			{ op: "add", path: `${passkeys}/2`, value: { credentialId: "k3", algorithm: 0 } },
		]);
		expect(read(store, passkeys)).toHaveLength(3);
	});

	it("acts as replace on a property", () => {
		const store = createBoard();

		expect(apply(store, [{ op: "add", path: "/language", value: "cs" }])).toStrictEqual([
			{ op: "add", path: "/language" },
		]);
		expect(read(store, "/language")).toBe("cs");
	});

	it("returns the element as it was right after the operation", () => {
		const store = createBoard();
		const [added] = apply(store, [
			{ op: "add", path: `${tickets}/-`, value: { id: "t3", title: "New" } },
			{ op: "replace", path: `${tickets}/2/title`, value: "Renamed" },
		]);

		expect(added).toMatchObject({ value: { id: "t3", title: "New" } });
		expect(read(store, `${tickets}/2/title`)).toBe("Renamed");
	});

	it("lets a later operation reach into an element an earlier one added", () => {
		const store = createBoard();

		apply(store, [
			{ op: "add", path: "/boards/-", value: { id: "b3", name: "New" } },
			{ op: "add", path: "/boards/2/tickets/-", value: { id: "t7", title: "Inside" } },
		]);

		expect(read(store, "/boards/2/tickets/0/title")).toBe("Inside");
	});

	it.each([
		[{ op: "add", path: "/boards/-", value: { id: "b1" } }, 'value.id is "b1", the id of another element in /boards.'],
		[
			{ op: "add", path: `${tickets}/3`, value: { title: "x" } },
			'"3" is not an index in /boards/0/tickets, which has length 2. A new element goes at an index up to 2, or at -.',
		],
		[{ op: "add", path: `${tickets}/-`, value: { status: "closed" } }, "value.status must be one of"],
		[{ op: "add", path: `${tickets}/-`, value: { color: "x" } }, 'value has an unknown property "color"'],
		[{ op: "add", path: `${tickets}/-`, value: polluted }, 'value has an unknown property "__proto__"'],
		[{ op: "add", path: "/language/x", value: "cs" }, '/language is one of "en", "cs" and has nothing below it.'],
		[{ op: "add", path: "/nope", value: 1 }, 'unknown property "nope"'],
		[{ op: "add", path: tickets, value: [] }, "/boards/0/tickets is an array, and only"],
		[{ op: "add", path: "", value: {} }, "The state is an object"],
	])("rejects %j", (operation, reason) => {
		expect(() => apply(createBoard(), [operation])).toThrow(OperationInvalidError);
		expect(() => apply(createBoard(), [operation])).toThrow(reason);
	});

	it("takes a new element only at the end of the path, so an index in the middle has to exist", () => {
		expect(() => apply(createBoard(), [{ op: "add", path: "/boards/2/tickets/-", value: {} }])).toThrow(
			/"2" is not an index in \/boards, which has length 2\.$/,
		);
		expect(() => apply(createBoard(), [{ op: "add", path: "/boards/-/tickets/-", value: {} }])).toThrow(
			/"-" is not an index in \/boards, which has length 2\.$/,
		);
	});

	it.each(["01", "-1", "1.5", "1e0", "length", ""])("rejects %j as the position of a new element", (segment) => {
		const reason = `"${segment}" is not an index`;

		expect(() => apply(createBoard(), [{ op: "add", path: `${labels}/${segment}`, value: "x" }])).toThrow(reason);
		expect(() => apply(createBoard(), [{ op: "move", from: `${labels}/0`, path: `${labels}/${segment}` }])).toThrow(
			reason,
		);
	});
});
