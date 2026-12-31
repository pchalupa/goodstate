import { describe, expect, it } from "vitest";

import { FifoQueue } from "./fifo-queue";

const failure = new Error("The disk is gone.");

describe("FifoQueue", () => {
	it("runs one piece of work at a time in the order it was added", async () => {
		const queue = new FifoQueue();
		const log: string[] = [];
		const work = (name: string) => async () => {
			log.push(`${name} starts`);
			await new Promise((resolve) => setTimeout(resolve));
			log.push(`${name} ends`);
		};

		await Promise.all([queue.add(work("first")), queue.add(work("second")), queue.add(work("third"))]);

		expect(log).toStrictEqual([
			"first starts",
			"first ends",
			"second starts",
			"second ends",
			"third starts",
			"third ends",
		]);
	});

	it("resolves with the result of the work", async () => {
		const queue = new FifoQueue();
		const first = queue.add(async () => 1);
		const second = queue.add(async () => "two");

		await expect(first).resolves.toBe(1);
		await expect(second).resolves.toBe("two");
	});

	it.each([
		["rejects", () => Promise.reject(failure)],
		[
			"throws",
			() => {
				throw failure;
			},
		],
	])("rejects with the error of work that %s and runs the work after it", async (_label, work) => {
		const queue = new FifoQueue();
		const failing = queue.add(work);
		const next = queue.add(async () => "next");

		await expect(failing).rejects.toBe(failure);
		await expect(next).resolves.toBe("next");
	});

	it("doesn't wait for work in another queue", async () => {
		const outer = new FifoQueue();
		const inner = new FifoQueue();

		await expect(outer.add(() => inner.add(async () => "done"))).resolves.toBe("done");
	});
});
