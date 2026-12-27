import { describe, expect, it, vi } from "vitest";

import { Observable } from "./observable";

describe("Observable", () => {
	it("passes the notified arguments to every observer", () => {
		const observable = new Observable<[string, number]>();
		const first = vi.fn();
		const second = vi.fn();

		observable.subscribe(first);
		observable.subscribe(second);
		observable.notify("changed", 2);

		expect(first).toHaveBeenCalledExactlyOnceWith("changed", 2);
		expect(second).toHaveBeenCalledExactlyOnceWith("changed", 2);
	});

	it("notifies an observer once per subscription", () => {
		const observable = new Observable();
		const observer = vi.fn();
		const unsubscribe = observable.subscribe(observer);

		observable.subscribe(observer);
		observable.notify();
		unsubscribe();
		observable.notify();

		expect(observer).toHaveBeenCalledTimes(3);
	});

	it("stops notifying an observer once its signal aborts", () => {
		const observable = new Observable();
		const observer = vi.fn();
		const controller = new AbortController();

		observable.subscribe(observer, { signal: controller.signal });
		observable.notify();
		controller.abort();
		observable.notify();

		expect(observer).toHaveBeenCalledOnce();
	});

	it("never notifies an observer subscribed with an aborted signal", () => {
		const observable = new Observable();
		const observer = vi.fn();

		observable.subscribe(observer, { signal: AbortSignal.abort() });
		observable.notify();

		expect(observer).not.toHaveBeenCalled();
	});

	it("keeps a later subscription of the observer when a stale unsubscribe runs again", () => {
		const observable = new Observable();
		const observer = vi.fn();
		const unsubscribe = observable.subscribe(observer);

		unsubscribe();
		observable.subscribe(observer);
		unsubscribe();
		observable.notify();

		expect(observer).toHaveBeenCalledOnce();
	});

	it("passes only the first notification to a one-shot observer", () => {
		const observable = new Observable<[string, number]>();
		const received: Array<[string, number]> = [];

		observable.once((value, count) => received.push([value, count]));
		observable.notify("first", 1);
		observable.notify("second", 2);

		expect(received).toStrictEqual([["first", 1]]);
	});

	it("can cancel a one-shot subscription before notification", () => {
		const observable = new Observable();
		let calls = 0;
		const unsubscribe = observable.once(() => calls++);

		unsubscribe();
		observable.notify();

		expect(calls).toBe(0);
	});

	it("does not call a one-shot observer during a nested notification", () => {
		const observable = new Observable<[string]>();
		const received: string[] = [];

		observable.once((value) => {
			received.push(value);

			if (value === "first") observable.notify("nested");
		});
		observable.notify("first");

		expect(received).toStrictEqual(["first"]);
	});

	it("notifies every observer when one unsubscribes during notification", () => {
		const observable = new Observable();
		const second = vi.fn();
		const unsubscribe = observable.subscribe(() => unsubscribe());

		observable.subscribe(second);
		observable.notify();

		expect(second).toHaveBeenCalledOnce();
	});

	it("notifies every observer when one throws, then rethrows the first error", () => {
		const observable = new Observable();
		const second = vi.fn();

		observable.subscribe(() => {
			throw new Error("first");
		});
		observable.subscribe(second);

		expect(() => observable.notify()).toThrow("first");
		expect(second).toHaveBeenCalledOnce();
	});
});
