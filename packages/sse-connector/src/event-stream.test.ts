import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { EventStream, type EventStreamDelegate } from "./event-stream";

let sources: FakeEventSource[] = [];

class FakeEventSource extends EventTarget {
	public static readonly CLOSED = 2;
	public readyState = 1;
	public onerror: (() => void) | null = null;
	public closed = false;

	constructor() {
		super();
		sources.push(this);
	}

	public close(): void {
		this.closed = true;
		this.readyState = FakeEventSource.CLOSED;
	}

	public emit(data: unknown, event: string): void {
		this.dispatchEvent(new MessageEvent(event, { data }));
	}

	public fail(): void {
		this.onerror?.();
	}

	public shutDown(): void {
		this.readyState = FakeEventSource.CLOSED;
		this.onerror?.();
	}
}

const url = new URL("http://remote.test/sync");

const open = () => {
	const stream = new EventStream(url, ["snapshot", "entries"]);
	const delegate = {
		eventStreamDidReceive: vi.fn<EventStreamDelegate["eventStreamDidReceive"]>(),
		eventStreamDidClose: vi.fn<EventStreamDelegate["eventStreamDidClose"]>(),
	};

	stream.delegate = delegate;
	stream.open();

	return { stream, delegate };
};

describe("EventStream", () => {
	beforeEach(() => {
		sources = [];
		vi.stubGlobal("EventSource", FakeEventSource);
	});

	afterEach(() => vi.unstubAllGlobals());

	it("forwards each listed event with its name and data", () => {
		const { delegate } = open();

		sources[0]?.emit("a", "snapshot");
		sources[0]?.emit("b", "entries");

		expect(delegate.eventStreamDidReceive.mock.calls).toStrictEqual([
			["snapshot", "a"],
			["entries", "b"],
		]);
	});

	it("ignores events it doesn't list", () => {
		const { delegate } = open();

		sources[0]?.emit("x", "other");

		expect(delegate.eventStreamDidReceive).not.toHaveBeenCalled();
	});

	it("ignores retries while connecting", () => {
		const { delegate } = open();

		sources[0]?.fail();

		expect(delegate.eventStreamDidClose).not.toHaveBeenCalled();
	});

	it("tells its delegate when the browser closes the stream", () => {
		const { delegate } = open();

		sources[0]?.shutDown();

		expect(delegate.eventStreamDidClose).toHaveBeenCalledExactlyOnceWith();
	});

	it("closes the event source", () => {
		const { stream } = open();

		stream.close();

		expect(sources[0]?.closed).toBe(true);
	});
});
