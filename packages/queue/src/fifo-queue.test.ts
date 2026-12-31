import { describe, expect, it } from "vitest";

import { FifoQueue } from "./fifo-queue";

const failure = new Error("The disk is gone.");

describe("FifoQueue", () => {
	it("runs one task at a time in the order they were added", async () => {
		const queue = new FifoQueue();
		const log: string[] = [];
		const task = (name: string) => async () => {
			log.push(`${name} starts`);
			await new Promise((resolve) => setTimeout(resolve));
			log.push(`${name} ends`);
		};

		await Promise.all([queue.add(task("first")), queue.add(task("second")), queue.add(task("third"))]);

		expect(log).toStrictEqual([
			"first starts",
			"first ends",
			"second starts",
			"second ends",
			"third starts",
			"third ends",
		]);
	});

	it("resolves with the result of the task", async () => {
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
	])("rejects with the error of a task that %s and runs the task after it", async (_label, task) => {
		const queue = new FifoQueue();
		const failing = queue.add(task);
		const next = queue.add(async () => "next");

		await expect(failing).rejects.toBe(failure);
		await expect(next).resolves.toBe("next");
	});

	it("doesn't wait for tasks in another queue", async () => {
		const outer = new FifoQueue();
		const inner = new FifoQueue();

		await expect(outer.add(() => inner.add(async () => "done"))).resolves.toBe("done");
	});
});
