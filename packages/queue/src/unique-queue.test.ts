import { describe, expect, it } from "vitest";

import { UniqueQueue } from "./unique-queue";

describe("UniqueQueue", () => {
	it("returns each waiting item once, in the order they were first added", () => {
		const queue = new UniqueQueue<string>();

		queue.add("title");
		queue.add("done");
		queue.add("title");

		expect(queue.flush()).toStrictEqual(["title", "done"]);
	});

	it("returns a flushed item again only after it's added again", () => {
		const queue = new UniqueQueue<string>();

		queue.add("title");
		queue.flush();

		expect(queue.flush()).toStrictEqual([]);

		queue.add("title");

		expect(queue.flush()).toStrictEqual(["title"]);
	});
});
