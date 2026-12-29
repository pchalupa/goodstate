import { afterEach, beforeEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import { EventStream, type EventStreamDelegate } from "./event-stream";

let sources: FakeEventSource[] = [];

class FakeEventSource extends EventTarget {
	public static readonly CLOSED = 2;
	public readyState = 1;
	public onerror: (() => void) | null = null;

	constructor() {
		super();
		sources.push(this);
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

	return delegate;
};

describe("EventStream", () => {
	beforeEach(() => {
		sources = [];
		vi.stubGlobal("EventSource", FakeEventSource);
	});

	afterEach(() => vi.unstubAllGlobals());

	it("tells its delegate only once the browser closes the stream for good", () => {
		const delegate = open();

		sources[0]?.fail();

		expect(delegate.eventStreamDidClose).not.toHaveBeenCalled();

		sources[0]?.shutDown();

		expect(delegate.eventStreamDidClose).toHaveBeenCalledExactlyOnceWith();
	});

	it("types the received event by the listed names", () => {
		const stream = new EventStream(url, ["snapshot", "entries"]);

		expectTypeOf(stream.delegate?.eventStreamDidReceive).parameter(0).toEqualTypeOf<"snapshot" | "entries">();
	});
});
