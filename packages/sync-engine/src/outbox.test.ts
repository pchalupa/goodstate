import { assert, describe, expect, it, vi } from "vitest";

import { Outbox, type OutboxDelegate } from "./outbox";

const flush = () => new Promise((resolve) => setTimeout(resolve));

const deferred = () => {
	let resolve: () => void = () => {};
	let reject: (reason: unknown) => void = () => {};
	const promise = new Promise<void>((onResolve, onReject) => {
		resolve = onResolve;
		reject = onReject;
	});

	return { promise, resolve, reject };
};

const outboxWithDelegate = () => {
	const outbox = new Outbox();
	const delegate = {
		outboxSend: vi.fn<OutboxDelegate["outboxSend"]>().mockResolvedValue(undefined),
		outboxDidFail: vi.fn<OutboxDelegate["outboxDidFail"]>(),
	};

	outbox.delegate = delegate;

	return { outbox, delegate };
};

describe("Outbox", () => {
	it("sends an added entry right away", () => {
		const { outbox, delegate } = outboxWithDelegate();

		outbox.add("language", "cs");

		expect(delegate.outboxSend).toHaveBeenCalledExactlyOnceWith("language", "cs");
	});

	it("sends each entry while an earlier entry of the same name is in flight", () => {
		const { outbox, delegate } = outboxWithDelegate();

		delegate.outboxSend.mockReturnValueOnce(deferred().promise);

		for (const language of ["cs", "en", "de"]) {
			outbox.add("language", language);
		}

		expect(delegate.outboxSend.mock.calls).toStrictEqual([
			["language", "cs"],
			["language", "en"],
			["language", "de"],
		]);
	});

	it("tells its delegate about each failed send once", async () => {
		const { outbox, delegate } = outboxWithDelegate();
		const error = new Error("write failed");

		delegate.outboxSend.mockRejectedValueOnce(error);
		outbox.add("language", "cs");
		await flush();

		expect(delegate.outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);
	});

	it("tells its delegate about a send that throws instead of rejecting", async () => {
		const { outbox, delegate } = outboxWithDelegate();
		const error = new Error("write failed");

		delegate.outboxSend.mockImplementationOnce(() => {
			throw error;
		});

		expect(() => outbox.add("language", "cs")).not.toThrow();

		await flush();

		expect(delegate.outboxDidFail).toHaveBeenCalledExactlyOnceWith(error);
	});

	describe("drain", () => {
		it("resolves when nothing is in flight", async () => {
			const { outbox } = outboxWithDelegate();

			await expect(outbox.drain()).resolves.toBeUndefined();
		});

		it("waits for every entry in flight", async () => {
			const { outbox, delegate } = outboxWithDelegate();
			const first = deferred();
			const second = deferred();
			const onDrained = vi.fn();

			delegate.outboxSend.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
			outbox.add("tickets", []);
			outbox.add("language", "cs");
			void outbox.drain().then(onDrained);
			first.resolve();
			await flush();

			expect(onDrained).not.toHaveBeenCalled();

			second.resolve();
			await flush();

			expect(onDrained).toHaveBeenCalledOnce();
		});

		it("rejects with an aggregate of the error when one entry fails to send", async () => {
			const { outbox, delegate } = outboxWithDelegate();
			const error = new Error("write failed");

			delegate.outboxSend.mockRejectedValueOnce(error);
			outbox.add("language", "cs");

			const drained = outbox.drain();

			await expect(drained).rejects.toBeInstanceOf(AggregateError);
			await expect(drained).rejects.toHaveProperty("errors", [error]);
		});

		it("rejects with every error when several entries fail to send", async () => {
			const { outbox, delegate } = outboxWithDelegate();
			const first = new Error("tickets failed");
			const second = new Error("language failed");

			delegate.outboxSend.mockRejectedValueOnce(first).mockRejectedValueOnce(second);
			outbox.add("tickets", []);
			outbox.add("language", "cs");

			const error = await outbox.drain().catch((reason: unknown) => reason);

			assert(error instanceof AggregateError);
			expect(error.errors).toStrictEqual([first, second]);
		});

		it("ignores an entry that failed before it started", async () => {
			const { outbox, delegate } = outboxWithDelegate();

			delegate.outboxSend.mockRejectedValueOnce(new Error("write failed"));
			outbox.add("language", "cs");
			await flush();

			await expect(outbox.drain()).resolves.toBeUndefined();
		});
	});
});
