import { describe, expect, it, vi } from "vitest";

import { NotificationQueue } from "./notification-queue";

describe("NotificationQueue", () => {
	it("notifies about every enqueued item in one call", () => {
		const notify = vi.fn();
		const queue = new NotificationQueue<string>(notify);

		queue.enqueue("title");
		queue.enqueue("done");
		queue.flush();

		expect(notify).toHaveBeenCalledExactlyOnceWith(["title", "done"]);
	});

	it("notifies about an item once, at its first place, however often it was enqueued", () => {
		const notify = vi.fn();
		const queue = new NotificationQueue<string>(notify);

		queue.enqueue("title");
		queue.enqueue("done");
		queue.enqueue("title");
		queue.flush();

		expect(notify).toHaveBeenCalledExactlyOnceWith(["title", "done"]);
	});

	it("doesn't notify when no item was enqueued", () => {
		const notify = vi.fn();
		const queue = new NotificationQueue<string>(notify);

		queue.flush();

		expect(notify).not.toHaveBeenCalled();
	});

	it("notifies only about the items enqueued since the last flush", () => {
		const received: Array<readonly string[]> = [];
		const queue = new NotificationQueue<string>((items) => received.push(items));

		queue.enqueue("title");
		queue.flush();
		queue.enqueue("done");
		queue.flush();
		queue.flush();

		expect(received).toStrictEqual([["title"], ["done"]]);
	});

	it("notifies about an item again when it's enqueued after a flush", () => {
		const received: Array<readonly string[]> = [];
		const queue = new NotificationQueue<string>((items) => received.push(items));

		queue.enqueue("title");
		queue.flush();
		queue.enqueue("title");
		queue.flush();

		expect(received).toStrictEqual([["title"], ["title"]]);
	});

	it("notifies about an item again when the receiver enqueues it during the flush", () => {
		const received: string[][] = [];
		const queue = new NotificationQueue<string>((items) => {
			received.push([...items]);

			if (received.length === 1) queue.enqueue("title");
		});

		queue.enqueue("title");
		queue.flush();
		queue.flush();

		expect(received).toStrictEqual([["title"], ["title"]]);
	});

	it("keeps an item enqueued during a flush for the next flush", () => {
		const received: string[][] = [];
		const queue = new NotificationQueue<string>((items) => {
			received.push([...items]);

			if (items.includes("title")) queue.enqueue("done");
		});

		queue.enqueue("title");
		queue.flush();

		expect(received).toStrictEqual([["title"]]);

		queue.flush();

		expect(received).toStrictEqual([["title"], ["done"]]);
	});

	it("doesn't notify about items again after the receiver throws", () => {
		const notify = vi.fn(() => {
			throw new Error("failed");
		});
		const queue = new NotificationQueue<string>(notify);

		queue.enqueue("title");

		expect(() => queue.flush()).toThrow("failed");

		queue.flush();

		expect(notify).toHaveBeenCalledOnce();
	});
});
