import { describe, expect, it, vi } from "vitest";

import type { Entries } from "./connector";
import { Outbox, type OutboxDelegate } from "./outbox";

const settle = () => new Promise((resolve) => setTimeout(resolve));

const deferred = <T>() => {
	let resolve: (value: T) => void = () => {};
	let reject: (reason: unknown) => void = () => {};
	const promise = new Promise<T>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});

	return { promise, resolve, reject };
};

const createOutbox = () => {
	const outbox = new Outbox();
	const outboxWillSend = vi.fn<(entries: Entries) => Promise<void>>(async () => {});
	const outboxDidFail = vi.fn<(error: unknown) => void>();
	const delegate: OutboxDelegate = { outboxWillSend, outboxDidFail };

	outbox.delegate = delegate;

	const sent = () => outboxWillSend.mock.calls.map(([entries]) => entries);

	return { outbox, outboxWillSend, outboxDidFail, sent };
};

describe("Outbox", () => {
	it("sends pushed entries as one batch on the next microtask", async () => {
		const { outbox, outboxWillSend } = createOutbox();

		outbox.push({ a: 1, b: 2 });

		expect(outboxWillSend).not.toHaveBeenCalled();

		await settle();

		expect(outboxWillSend).toHaveBeenCalledExactlyOnceWith({ a: 1, b: 2 });
	});

	it("sends pushes made in the same tick as one batch", async () => {
		const { outbox, sent } = createOutbox();

		outbox.push({ a: 1 });
		outbox.push({ a: 2, b: 1 });
		await settle();

		expect(sent()).toStrictEqual([{ a: 2, b: 1 }]);
	});

	it("sends a root named __proto__ as an entry", async () => {
		const { outbox, sent } = createOutbox();

		outbox.push(Object.fromEntries([["__proto__", 1]]));
		await settle();

		expect(sent()).toStrictEqual([Object.fromEntries([["__proto__", 1]])]);
	});

	it("sends nothing for an empty push", async () => {
		const { outbox, outboxWillSend } = createOutbox();

		outbox.push({});

		await expect(outbox.flush()).resolves.toBeUndefined();
		expect(outboxWillSend).not.toHaveBeenCalled();
	});

	it("sends one batch at a time and keeps each root's latest entry queued meanwhile", async () => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1 });
		await settle();
		outbox.push({ a: 2, b: 1 });
		outbox.push({ a: 3 });
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }]);

		sending.resolve();
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }, { a: 3, b: 1 }]);
	});

	it("reports a failed batch once and sends its roots with the next push", async () => {
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockRejectedValueOnce(error);
		outbox.push({ a: 1, b: 1 });
		await settle();

		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);

		outbox.push({ a: 2 });
		await settle();

		expect(sent()).toStrictEqual([
			{ a: 1, b: 1 },
			{ a: 2, b: 1 },
		]);
	});

	it("retries right away with entries queued while the failed batch was in flight", async () => {
		const sending = deferred<void>();
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1, b: 1 });
		await settle();
		outbox.push({ a: 2 });
		sending.reject(error);
		await settle();

		expect(sent()).toStrictEqual([
			{ a: 1, b: 1 },
			{ a: 2, b: 1 },
		]);
		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);
	});

	it("treats a send that throws like a rejected one", async () => {
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockImplementationOnce(() => {
			throw error;
		});

		expect(() => outbox.push({ a: 1 })).not.toThrow();

		await settle();

		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);

		outbox.push({ b: 1 });
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }, { a: 1, b: 1 }]);
	});

	it("doesn't send a second batch when the delegate pushes during a send", async () => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockImplementationOnce(() => {
			outbox.push({ echo: 1 });

			return sending.promise;
		});
		outbox.push({ a: 1 });
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }]);

		sending.resolve();
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }, { echo: 1 }]);
	});

	it("keeps and reports a batch from before clear that fails", async () => {
		const sending = deferred<void>();
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1 });
		await settle();
		outbox.clear();
		sending.reject(error);
		await settle();

		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);
		await expect(outbox.flush()).resolves.toBeUndefined();
		expect(sent()).toStrictEqual([{ a: 1 }, { a: 1 }]);
	});

	it("drops roots queued behind a batch in flight on clear", async () => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1 });
		await settle();
		outbox.push({ b: 1 });
		outbox.clear();
		sending.resolve();
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }]);
	});

	it.each([
		["fails", (sending: ReturnType<typeof deferred<void>>) => sending.reject(new Error("send failed")), { b: 1, a: 1 }],
		["succeeds", (sending: ReturnType<typeof deferred<void>>) => sending.resolve(), { b: 1 }],
	])("sends entries pushed after clear when the batch from before %s", async (_outcome, settleSending, next) => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1 });
		await settle();
		outbox.clear();
		outbox.push({ b: 1 });
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }]);

		settleSending(sending);
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }, next]);
	});

	describe("flush", () => {
		it("resolves when nothing is pending", async () => {
			const { outbox } = createOutbox();

			await expect(outbox.flush()).resolves.toBeUndefined();
		});

		it("waits for entries queued while it drains", async () => {
			const first = deferred<void>();
			const second = deferred<void>();
			const { outbox, outboxWillSend, sent } = createOutbox();
			const onFlushed = vi.fn();

			outboxWillSend.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
			outbox.push({ a: 1 });
			void outbox.flush().then(onFlushed);
			await settle();
			outbox.push({ a: 2 });
			first.resolve();
			await settle();

			expect(sent()).toStrictEqual([{ a: 1 }, { a: 2 }]);
			expect(onFlushed).not.toHaveBeenCalled();

			second.resolve();
			await settle();

			expect(onFlushed).toHaveBeenCalledOnce();
		});

		it("resends roots left from a failed batch", async () => {
			const { outbox, outboxWillSend, sent } = createOutbox();

			outboxWillSend.mockRejectedValueOnce(new Error("send failed"));
			outbox.push({ a: 1 });
			await settle();

			await expect(outbox.flush()).resolves.toBeUndefined();
			expect(sent()).toStrictEqual([{ a: 1 }, { a: 1 }]);
		});

		it("rejects with the error of a send that throws", async () => {
			const error = new Error("send failed");
			const { outbox, outboxWillSend } = createOutbox();

			outboxWillSend.mockImplementationOnce(() => {
				throw error;
			});
			outbox.push({ a: 1 });

			await expect(outbox.flush()).rejects.toBe(error);
		});

		it("rejects each flush while sends keep failing", async () => {
			const error = new Error("send failed");
			const { outbox, outboxWillSend, outboxDidFail } = createOutbox();

			outboxWillSend.mockRejectedValue(error);
			outbox.push({ a: 1 });
			await settle();

			await expect(outbox.flush()).rejects.toBe(error);
			await expect(outbox.flush()).rejects.toBe(error);
			expect(outboxWillSend).toHaveBeenCalledTimes(3);
			expect(outboxDidFail).toHaveBeenCalledTimes(3);
		});
	});
});
