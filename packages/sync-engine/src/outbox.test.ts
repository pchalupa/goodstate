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
	it("sends pushed entries as one batch right away", () => {
		const { outbox, outboxWillSend } = createOutbox();

		outbox.push({ a: 1, b: 2 });

		expect(outboxWillSend).toHaveBeenCalledExactlyOnceWith({ a: 1, b: 2 });
	});

	it("sends a root named __proto__ as an entry", () => {
		const { outbox, sent } = createOutbox();

		outbox.push(Object.fromEntries([["__proto__", 1]]));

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
		outbox.push({ a: 2, b: 1 });
		outbox.push({ a: 3 });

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

		expect(sent()).toStrictEqual([{ a: 1 }]);

		sending.resolve();
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }, { echo: 1 }]);
	});

	it("neither keeps nor reports a batch from before clear that fails", async () => {
		const sending = deferred<void>();
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1 });
		outbox.clear();
		sending.reject(error);
		await settle();

		expect(outboxDidFail).not.toHaveBeenCalled();
		await expect(outbox.flush()).resolves.toBeUndefined();
		expect(outboxWillSend).toHaveBeenCalledOnce();
	});

	it.each([
		["fails", (sending: ReturnType<typeof deferred<void>>) => sending.reject(new Error("send failed"))],
		["succeeds", (sending: ReturnType<typeof deferred<void>>) => sending.resolve()],
	])("sends entries pushed after clear when the batch from before %s", async (_outcome, settleSending) => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push({ a: 1 });
		outbox.clear();
		outbox.push({ b: 1 });

		expect(sent()).toStrictEqual([{ a: 1 }]);

		settleSending(sending);
		await settle();

		expect(sent()).toStrictEqual([{ a: 1 }, { b: 1 }]);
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
			outbox.push({ a: 2 });
			first.resolve();
			await settle();

			expect(sent()).toStrictEqual([{ a: 1 }, { a: 2 }]);
			expect(onFlushed).not.toHaveBeenCalled();

			second.resolve();
			await settle();

			expect(onFlushed).toHaveBeenCalledOnce();
		});

		it.each([
			["resolves", (sending: ReturnType<typeof deferred<void>>) => sending.resolve()],
			["rejects", (sending: ReturnType<typeof deferred<void>>) => sending.reject(new Error("send failed"))],
		])("rejects when clear drops roots it waits for and the batch in flight %s", async (_outcome, settleSending) => {
			const sending = deferred<void>();
			const { outbox, outboxWillSend } = createOutbox();

			outboxWillSend.mockReturnValueOnce(sending.promise);
			outbox.push({ a: 1 });
			outbox.push({ b: 1 });

			const flushed = outbox.flush();

			outbox.clear();
			settleSending(sending);

			await expect(flushed).rejects.toThrow("Pending roots were cleared before they were delivered");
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
