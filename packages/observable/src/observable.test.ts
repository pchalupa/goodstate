import { describe, expect, it, vi } from "vitest";

import { Observable } from "./observable";

describe("Observable", () => {
	it("passes the notified arguments to every observer", () => {
		const subject = new Observable<[string, number]>();
		const first = vi.fn();
		const second = vi.fn();

		subject.subscribe(first);
		subject.subscribe(second);
		subject.notify("changed", 2);

		expect(first).toHaveBeenCalledExactlyOnceWith("changed", 2);
		expect(second).toHaveBeenCalledExactlyOnceWith("changed", 2);
	});

	it("stops notifying only the unsubscribed observer", () => {
		const subject = new Observable();
		const removed = vi.fn();
		const kept = vi.fn();

		const unsubscribe = subject.subscribe(removed);

		subject.subscribe(kept);
		unsubscribe();
		subject.notify();

		expect(removed).not.toHaveBeenCalled();
		expect(kept).toHaveBeenCalledOnce();
	});

	it("notifies an observer once per subscription", () => {
		const subject = new Observable();
		const observer = vi.fn();
		const unsubscribe = subject.subscribe(observer);

		subject.subscribe(observer);
		subject.notify();
		unsubscribe();
		subject.notify();

		expect(observer).toHaveBeenCalledTimes(3);
	});

	it("stops notifying an observer once its signal aborts", () => {
		const subject = new Observable();
		const observer = vi.fn();
		const controller = new AbortController();

		subject.subscribe(observer, { signal: controller.signal });
		subject.notify();
		controller.abort();
		subject.notify();

		expect(observer).toHaveBeenCalledOnce();
	});

	it("never notifies an observer subscribed with an aborted signal", () => {
		const subject = new Observable();
		const observer = vi.fn();

		subject.subscribe(observer, { signal: AbortSignal.abort() });
		subject.notify();

		expect(observer).not.toHaveBeenCalled();
	});

	it("keeps a later subscription of the observer when an earlier one's signal aborts after it unsubscribed", () => {
		const subject = new Observable();
		const observer = vi.fn();
		const controller = new AbortController();
		const unsubscribe = subject.subscribe(observer, { signal: controller.signal });

		unsubscribe();
		subject.subscribe(observer);
		controller.abort();
		subject.notify();

		expect(observer).toHaveBeenCalledOnce();
	});

	it("keeps a later subscription of the observer when an earlier subscription's signal aborts", () => {
		const subject = new Observable();
		const observer = vi.fn();
		const first = new AbortController();
		const second = new AbortController();

		subject.subscribe(observer, { signal: first.signal });
		subject.subscribe(observer, { signal: second.signal });
		first.abort();
		subject.subscribe(observer);
		second.abort();
		subject.notify();

		expect(observer).toHaveBeenCalledOnce();
	});

	it("keeps a later subscription of the observer when a stale unsubscribe runs again", () => {
		const subject = new Observable();
		const observer = vi.fn();
		const unsubscribe = subject.subscribe(observer);

		unsubscribe();
		subject.subscribe(observer);
		unsubscribe();
		subject.notify();

		expect(observer).toHaveBeenCalledOnce();
	});

	it("passes only the first notification to a one-shot observer", () => {
		const subject = new Observable<[string, number]>();
		const received: Array<[string, number]> = [];

		subject.once((value, count) => received.push([value, count]));
		subject.notify("first", 1);
		subject.notify("second", 2);

		expect(received).toStrictEqual([["first", 1]]);
	});

	it("can cancel a one-shot subscription before notification", () => {
		const subject = new Observable();
		let calls = 0;
		const unsubscribe = subject.once(() => calls++);

		unsubscribe();
		subject.notify();

		expect(calls).toBe(0);
	});

	it("does not call a one-shot observer during a nested notification", () => {
		const subject = new Observable<[string]>();
		const received: string[] = [];

		subject.once((value) => {
			received.push(value);

			if (value === "first") subject.notify("nested");
		});
		subject.notify("first");

		expect(received).toStrictEqual(["first"]);
	});

	it("removes a one-shot observer even when it throws", () => {
		const subject = new Observable();
		const error = new Error("observer failed");

		subject.once(() => {
			throw error;
		});

		expect(() => subject.notify()).toThrow(error);
		expect(() => subject.notify()).not.toThrow();
	});

	it("notifies every observer when one unsubscribes during notification", () => {
		const subject = new Observable();
		const second = vi.fn();
		const unsubscribe = subject.subscribe(() => unsubscribe());

		subject.subscribe(second);
		subject.notify();

		expect(second).toHaveBeenCalledOnce();
	});

	it("notifies every observer when one throws, then rethrows the first error", () => {
		const subject = new Observable();
		const second = vi.fn();

		subject.subscribe(() => {
			throw new Error("first");
		});
		subject.subscribe(second);

		expect(() => subject.notify()).toThrow("first");
		expect(second).toHaveBeenCalledOnce();
	});
});
