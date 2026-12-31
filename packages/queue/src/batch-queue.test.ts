import { describe, expect, it } from "vitest";

import { BatchQueue } from "./batch-queue";

const failure = new Error("The server is down.");

const settle = () => new Promise((resolve) => setTimeout(resolve));

const createQueue = () => {
	const batches: Array<Record<string, number>> = [];
	const runs: Array<PromiseWithResolvers<void>> = [];
	const queue = new BatchQueue<number>((batch) => {
		const run = Promise.withResolvers<void>();

		batches.push(batch);
		runs.push(run);

		return run.promise;
	});

	return { queue, batches, runs };
};

describe("BatchQueue", () => {
	it("hands over values added in the same tick as one batch with the newest value of every key", async () => {
		const { queue, batches, runs } = createQueue();
		const added = Promise.all([queue.add({ a: 1, b: 1 }), queue.add({ a: 2, c: 1 })]);

		await settle();
		runs[0]?.resolve();

		await expect(added).resolves.toBeDefined();
		expect(batches).toStrictEqual([{ a: 2, b: 1, c: 1 }]);
	});

	it("hands over values added while a batch runs as one batch after it", async () => {
		const { queue, batches, runs } = createQueue();

		void queue.add({ a: 1, b: 1 });
		await settle();
		void queue.add({ a: 2 });
		void queue.add({ a: 3, c: 1 });
		await settle();

		expect(batches).toStrictEqual([{ a: 1, b: 1 }]);

		runs[0]?.resolve();
		await settle();

		expect(batches).toStrictEqual([
			{ a: 1, b: 1 },
			{ a: 3, c: 1 },
		]);
	});

	it("hands over values processBatch adds itself in the next batch", async () => {
		const batches: Array<Record<string, number>> = [];
		const queue: BatchQueue<number> = new BatchQueue(async (batch) => {
			batches.push(batch);

			if (batches.length === 1) void queue.add({ b: 1 });
		});

		await queue.add({ a: 1 });
		await settle();

		expect(batches).toStrictEqual([{ a: 1 }, { b: 1 }]);
	});

	it("takes the values as they are when they're added", async () => {
		const { queue, batches } = createQueue();
		const values = { a: 1 };

		void queue.add(values);
		values.a = 2;
		await settle();

		expect(batches).toStrictEqual([{ a: 1 }]);
	});

	it("keeps a value whose key is __proto__", async () => {
		const { queue, batches } = createQueue();

		void queue.add(Object.fromEntries([["__proto__", 1]]));
		await settle();

		expect(batches).toStrictEqual([Object.fromEntries([["__proto__", 1]])]);
	});

	it.each([
		["rejects", () => Promise.reject(failure)],
		[
			"throws",
			() => {
				throw failure;
			},
		],
	])("rejects with the error of processBatch when it %s", async (_label, processBatch) => {
		await expect(new BatchQueue(processBatch).add({ a: 1 })).rejects.toBe(failure);
	});

	it("hands over the values of a failed batch with the next one unless newer ones replaced them", async () => {
		const { queue, batches, runs } = createQueue();
		const failing = queue.add({ a: 1, b: 1 });

		await settle();
		void queue.add({ a: 2 });
		runs[0]?.reject(failure);

		await expect(failing).rejects.toBe(failure);
		await settle();

		expect(batches).toStrictEqual([
			{ a: 1, b: 1 },
			{ a: 2, b: 1 },
		]);
	});

	it("runs once for everyone who waits behind a failing batch", async () => {
		const { queue, batches, runs } = createQueue();
		const failing = queue.add({ a: 1 });

		await settle();

		const waiting = Promise.all([queue.add({ b: 1 }), queue.add({ c: 1 }), queue.flush()]);

		runs[0]?.reject(failure);

		await expect(failing).rejects.toBe(failure);
		await settle();
		runs[1]?.resolve();

		await expect(waiting).resolves.toBeDefined();
		expect(batches).toStrictEqual([{ a: 1 }, { a: 1, b: 1, c: 1 }]);
	});

	describe("flush", () => {
		it("waits for the values added before it and not for later ones", async () => {
			const { queue, runs } = createQueue();
			const log: string[] = [];

			void queue.add({ a: 1 });
			void queue.flush().then(() => log.push("flushed"));
			await settle();
			void queue.add({ a: 2 });

			expect(log).toStrictEqual([]);

			runs[0]?.resolve();
			await settle();

			expect(log).toStrictEqual(["flushed"]);
			expect(runs).toHaveLength(2);
		});

		it("waits for a batch that already runs", async () => {
			const { queue, runs } = createQueue();
			const log: string[] = [];

			void queue.add({ a: 1 });
			await settle();
			void queue.flush().then(() => log.push("flushed"));
			await settle();

			expect(log).toStrictEqual([]);

			runs[0]?.resolve();
			await settle();

			expect(log).toStrictEqual(["flushed"]);
		});

		it("hands over the values of a failed batch again", async () => {
			const { queue, batches, runs } = createQueue();
			const failing = queue.add({ a: 1 });

			await settle();
			runs[0]?.reject(failure);

			await expect(failing).rejects.toBe(failure);

			const flushed = queue.flush();

			await settle();
			runs[1]?.resolve();

			await expect(flushed).resolves.toBeUndefined();
			expect(batches).toStrictEqual([{ a: 1 }, { a: 1 }]);
		});

		it("processes no batch when no value waits", async () => {
			const { queue, batches } = createQueue();

			await queue.add({});

			await expect(queue.flush()).resolves.toBeUndefined();
			expect(batches).toStrictEqual([]);
		});
	});
});
