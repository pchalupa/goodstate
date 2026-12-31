import { describe, expect, it, vi } from "vitest";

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
	const outboxWillSend = vi.fn<(roots: readonly string[]) => Promise<void>>(async () => {});
	const outboxDidFail = vi.fn<(error: unknown) => void>();
	const delegate: OutboxDelegate = { outboxWillSend, outboxDidFail };

	outbox.delegate = delegate;

	const sent = () => outboxWillSend.mock.calls.map(([roots]) => roots.toSorted());

	return { outbox, outboxWillSend, outboxDidFail, sent };
};

describe("Outbox", () => {
	it("sends pushes made in the same tick as one batch on the next microtask", async () => {
		const { outbox, outboxWillSend, sent } = createOutbox();

		outbox.push(["a"]);
		outbox.push(["a", "b"]);

		expect(outboxWillSend).not.toHaveBeenCalled();

		await settle();

		expect(sent()).toStrictEqual([["a", "b"]]);
	});

	it("sends a root named __proto__", async () => {
		const { outbox, sent } = createOutbox();

		outbox.push(["__proto__"]);
		await settle();

		expect(sent()).toStrictEqual([["__proto__"]]);
	});

	it("sends nothing for an empty push", async () => {
		const { outbox, outboxWillSend } = createOutbox();

		outbox.push([]);

		await expect(outbox.flush()).resolves.toBeUndefined();
		expect(outboxWillSend).not.toHaveBeenCalled();
	});

	it("sends one batch at a time and queues each root once meanwhile", async () => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push(["a"]);
		await settle();
		outbox.push(["a", "b"]);
		outbox.push(["a"]);
		await settle();

		expect(sent()).toStrictEqual([["a"]]);

		sending.resolve();
		await settle();

		expect(sent()).toStrictEqual([["a"], ["a", "b"]]);
	});

	it("reports a failed batch once and sends its roots with the next push", async () => {
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockRejectedValueOnce(error);
		outbox.push(["a", "b"]);
		await settle();

		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);

		outbox.push(["a", "c"]);
		await settle();

		expect(sent()).toStrictEqual([
			["a", "b"],
			["a", "b", "c"],
		]);
	});

	it("retries right away with roots queued while the failed batch was in flight", async () => {
		const sending = deferred<void>();
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockReturnValueOnce(sending.promise);
		outbox.push(["a", "b"]);
		await settle();
		outbox.push(["a", "c"]);
		sending.reject(error);
		await settle();

		expect(sent()).toStrictEqual([
			["a", "b"],
			["a", "b", "c"],
		]);
		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);
	});

	it("treats a send that throws like a rejected one", async () => {
		const error = new Error("send failed");
		const { outbox, outboxWillSend, outboxDidFail, sent } = createOutbox();

		outboxWillSend.mockImplementationOnce(() => {
			throw error;
		});

		expect(() => outbox.push(["a"])).not.toThrow();

		await settle();

		expect(outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);

		outbox.push(["b"]);
		await settle();

		expect(sent()).toStrictEqual([["a"], ["a", "b"]]);
	});

	it("doesn't send a second batch when the delegate pushes during a send", async () => {
		const sending = deferred<void>();
		const { outbox, outboxWillSend, sent } = createOutbox();

		outboxWillSend.mockImplementationOnce(() => {
			outbox.push(["echo"]);

			return sending.promise;
		});
		outbox.push(["a"]);
		await settle();

		expect(sent()).toStrictEqual([["a"]]);

		sending.resolve();
		await settle();

		expect(sent()).toStrictEqual([["a"], ["echo"]]);
	});

	describe("flush", () => {
		it("doesn't wait for roots pushed after its batch went out", async () => {
			const first = deferred<void>();
			const second = deferred<void>();
			const { outbox, outboxWillSend, sent } = createOutbox();
			const onFlushed = vi.fn();

			outboxWillSend.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
			outbox.push(["a"]);
			void outbox.flush().then(onFlushed);
			await settle();
			outbox.push(["a"]);
			first.resolve();
			await settle();

			expect(sent()).toStrictEqual([["a"], ["a"]]);
			expect(onFlushed).toHaveBeenCalledOnce();
		});

		it("rejects when its batch fails, even when newer roots wait to go out", async () => {
			const sending = deferred<void>();
			const error = new Error("send failed");
			const { outbox, outboxWillSend, sent } = createOutbox();

			outboxWillSend.mockReturnValueOnce(sending.promise);
			outbox.push(["a"]);

			const flushed = outbox.flush();

			await settle();
			outbox.push(["b"]);
			sending.reject(error);

			await expect(flushed).rejects.toBe(error);
			await settle();

			expect(sent()).toStrictEqual([["a"], ["a", "b"]]);
		});

		it("shares one resend between all flushes that wait behind a failing batch", async () => {
			const sending = deferred<void>();
			const { outbox, outboxWillSend, sent } = createOutbox();

			outboxWillSend.mockReturnValueOnce(sending.promise);
			outbox.push(["a"]);
			await settle();

			const flushed = Promise.all([outbox.flush(), outbox.flush(), outbox.flush()]);

			sending.reject(new Error("send failed"));

			await expect(flushed).resolves.toBeDefined();
			expect(sent()).toStrictEqual([["a"], ["a"]]);
		});

		it("rejects each flush while sends keep failing", async () => {
			const error = new Error("send failed");
			const { outbox, outboxWillSend, outboxDidFail } = createOutbox();

			outboxWillSend.mockRejectedValue(error);
			outbox.push(["a"]);
			await settle();

			await expect(outbox.flush()).rejects.toBe(error);
			await expect(outbox.flush()).rejects.toBe(error);
			expect(outboxWillSend).toHaveBeenCalledTimes(3);
			expect(outboxDidFail).toHaveBeenCalledTimes(3);
		});
	});
});
