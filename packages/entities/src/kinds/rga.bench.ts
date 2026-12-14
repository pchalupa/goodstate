import { Time } from "@goodstate/time";
import { describe, it } from "vitest";

import { Codec } from "../codec";
import type { Entity } from "../entity";
import { LWWRegister } from "./lww-register";
import { RGA } from "./rga";

const options = { time: 0, iterations: 256, warmupTime: 0, warmupIterations: 64 };
const timestamp = new Time(Date.UTC(2026, 0, 1), 0, "00000000-0000-4000-8000-000000000001");

function createList() {
	return new RGA<Entity>(
		Array.from({ length: 1_000 }, (_, index) => new LWWRegister(`Ticket ${index}`, `item${index}`, timestamp)),
		"list",
	);
}

describe("RGA", () => {
	it("merges an equal list of 1,000 items", async ({ bench }) => {
		const list = createList();
		const remote = RGA.decode(JSON.parse(JSON.stringify(list.encode())), new Codec());

		await bench("list.merge(remote)", () => list.merge(remote)).run(options);
	});

	it("encodes a list of 1,000 items", async ({ bench }) => {
		const list = createList();

		await bench("list.encode()", () => list.encode()).run(options);
	});

	it("appends an item to a list of 1,000 items by assigning current", async ({ bench }) => {
		const list = createList();
		let next = 0;

		await bench("list.current = [...list.current, item]", () => {
			list.current = [...list.current, new LWWRegister("Ticket", `appended${next++}`, timestamp)];
		}).run(options);
	});

	it("reads the current items right after appending to a list of 1,000 items", async ({ bench }) => {
		function appended() {
			const list = createList();

			list.current = [...list.current, new LWWRegister("Ticket", "appended", timestamp)];

			return list;
		}

		const sample = {
			list: appended(),
			beforeEach() {
				sample.list = appended();
			},
		};

		await bench("list.current", sample, () => sample.list.current).run(options);
	});

	it("reads the current items of an unchanged list of 1,000 items", async ({ bench }) => {
		const list = createList();

		await bench("list.current", () => list.current).run(options);
	});
});
