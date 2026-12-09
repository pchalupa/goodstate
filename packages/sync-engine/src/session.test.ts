import { describe, expect, it, vi } from "vitest";

import { Session, type SessionDelegate, type SessionEvent, type SessionState } from "./session";

const states: SessionState[] = ["idle", "connecting", "connected", "disconnected", "disposed"];
const events: SessionEvent[] = ["connect", "succeed", "fail", "drop", "reopen", "retry", "dispose"];

const transitions: Array<[SessionState, SessionEvent, SessionState]> = [
	["idle", "connect", "connecting"],
	["connecting", "succeed", "connected"],
	["connecting", "fail", "disconnected"],
	["connecting", "drop", "disconnected"],
	["connected", "drop", "disconnected"],
	["connected", "reopen", "connecting"],
	["disconnected", "retry", "connecting"],
	["idle", "dispose", "disposed"],
	["connecting", "dispose", "disposed"],
	["connected", "dispose", "disposed"],
	["disconnected", "dispose", "disposed"],
];

describe("Session.transition", () => {
	it.each(
		states.flatMap((from) =>
			events.map((event): [SessionState, SessionEvent, SessionState] => [
				from,
				event,
				transitions.find(([state, on]) => state === from && on === event)?.[2] ?? from,
			]),
		),
	)("moves from %s on %s to %s", (from, event, expected) => {
		expect(Session.transition(from, event)).toBe(expected);
	});
});

describe("Session", () => {
	const flush = () => new Promise((resolve) => setTimeout(resolve));

	const delegateMock = () => ({
		sessionWillOpen: vi.fn<SessionDelegate["sessionWillOpen"]>(),
		sessionDidConnect: vi.fn<SessionDelegate["sessionDidConnect"]>(),
		sessionDidClose: vi.fn<SessionDelegate["sessionDidClose"]>(),
	});

	it("starts idle", () => {
		expect(new Session().idle).toBe(true);
	});

	it("connects once sessionWillOpen resolves", async () => {
		const session = new Session();
		const delegate = delegateMock();

		session.delegate = delegate;
		session.connect();

		expect(session.connecting).toBe(true);

		await flush();

		expect(delegate.sessionWillOpen).toHaveBeenCalledExactlyOnceWith(expect.any(AbortSignal));
		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(false);
		expect(delegate.sessionDidConnect).toHaveBeenCalledExactlyOnceWith();
		expect(delegate.sessionDidConnect).toHaveBeenCalledAfter(delegate.sessionWillOpen);
		expect(session.connected).toBe(true);
	});

	it("disconnects for good when sessionWillOpen rejects", async () => {
		const session = new Session();
		const delegate = delegateMock();

		delegate.sessionWillOpen.mockRejectedValueOnce(new Error("failure"));
		session.delegate = delegate;
		session.connect();
		await flush();

		expect(delegate.sessionWillOpen).toHaveBeenCalledOnce();
		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(true);
		expect(delegate.sessionDidConnect).not.toHaveBeenCalled();
		expect(delegate.sessionDidClose).toHaveBeenCalledExactlyOnceWith();
		expect(session.disconnected).toBe(true);
	});

	it("closes once and aborts the signal on drop", async () => {
		const session = new Session();
		const delegate = delegateMock();

		session.delegate = delegate;
		session.connect();
		await flush();
		session.drop();
		session.drop();

		expect(session.disconnected).toBe(true);

		session.dispose();

		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(true);
		expect(delegate.sessionDidClose).toHaveBeenCalledExactlyOnceWith();
	});

	it("closes, then opens a new attempt on reopen", async () => {
		const session = new Session();
		const delegate = delegateMock();

		session.delegate = delegate;
		session.connect();
		await flush();

		const signal = delegate.sessionWillOpen.mock.lastCall?.[0];

		delegate.sessionWillOpen.mockClear();
		session.reopen();

		expect(signal?.aborted).toBe(true);
		expect(delegate.sessionDidClose).toHaveBeenCalledExactlyOnceWith();
		expect(delegate.sessionWillOpen).toHaveBeenCalledAfter(delegate.sessionDidClose);
		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(false);
		expect(session.connecting).toBe(true);

		await flush();

		expect(delegate.sessionDidConnect).toHaveBeenCalledTimes(2);
		expect(session.connected).toBe(true);
	});

	it("ignores drop when idle or disposed", () => {
		const session = new Session();
		const delegate = delegateMock();

		session.delegate = delegate;
		session.drop();

		expect(session.idle).toBe(true);

		session.dispose();
		session.drop();

		expect(session.disposed).toBe(true);
		expect(delegate.sessionDidClose).not.toHaveBeenCalled();
	});

	it("handles dispose from inside sessionDidClose after the close", async () => {
		const session = new Session();
		const delegate = delegateMock();

		delegate.sessionWillOpen.mockRejectedValueOnce(new Error("failure"));
		delegate.sessionDidClose.mockImplementation(() => session.dispose());
		session.delegate = delegate;
		session.connect();
		await flush();

		expect(delegate.sessionDidClose).toHaveBeenCalledExactlyOnceWith();
		expect(session.disposed).toBe(true);
	});

	it("handles drop from inside sessionDidConnect after the connect", async () => {
		const session = new Session();
		const delegate = delegateMock();

		delegate.sessionDidConnect.mockImplementation(() => session.drop());
		session.delegate = delegate;
		session.connect();
		await flush();

		expect(delegate.sessionDidConnect).toHaveBeenCalledExactlyOnceWith();
		expect(delegate.sessionDidClose).toHaveBeenCalledExactlyOnceWith();
		expect(delegate.sessionDidClose).toHaveBeenCalledAfter(delegate.sessionDidConnect);
		expect(session.disconnected).toBe(true);
	});

	it("ignores an open that settles after dispose", async () => {
		const session = new Session();
		const delegate = delegateMock();

		session.delegate = delegate;
		session.connect();
		session.dispose();

		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(true);
		expect(delegate.sessionDidClose).toHaveBeenCalledExactlyOnceWith();

		await flush();

		expect(delegate.sessionDidConnect).not.toHaveBeenCalled();
		expect(session.disposed).toBe(true);
	});

	it("opens a new attempt on retry after a failed attempt", async () => {
		const session = new Session();
		const delegate = delegateMock();

		delegate.sessionWillOpen.mockRejectedValueOnce(new Error("failure"));
		session.delegate = delegate;
		session.connect();
		await flush();
		session.retry();
		await flush();

		expect(session.connected).toBe(true);
		expect(delegate.sessionWillOpen).toHaveBeenCalledTimes(2);
		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(false);
		expect(delegate.sessionDidClose).toHaveBeenCalledOnce();
	});

	it("notifies changes after each transition's effects", async () => {
		const session = new Session();
		const delegate = delegateMock();
		const records: Array<[SessionState, SessionState, number]> = [];

		session.delegate = delegate;
		session.changes.subscribe((state) => {
			records.push([state, session.state, delegate.sessionDidConnect.mock.calls.length]);
		});
		session.connect();
		await flush();
		session.drop();
		session.retry();
		await flush();
		session.dispose();

		expect(records).toStrictEqual([
			["connecting", "connecting", 0],
			["connected", "connected", 1],
			["disconnected", "disconnected", 1],
			["connecting", "connecting", 1],
			["connected", "connected", 2],
			["disposed", "disposed", 2],
		]);
	});

	it("does not notify ignored events", () => {
		const session = new Session();
		const observer = vi.fn();

		session.changes.subscribe(observer);
		session.drop();
		session.retry();
		session.reopen();

		expect(observer).not.toHaveBeenCalled();
	});

	it("queues an event sent from a changes observer", () => {
		const session = new Session();
		const delegate = delegateMock();
		const statesAfterDispose: SessionState[] = [];
		const observer = vi.fn((state: SessionState) => {
			if (state === "connecting") {
				session.dispose();
				statesAfterDispose.push(session.state);
			}
		});
		const laterObserver = vi.fn();

		session.delegate = delegate;
		session.changes.subscribe(observer);
		session.changes.subscribe(laterObserver);
		session.connect();

		expect(statesAfterDispose).toStrictEqual(["connecting"]);
		expect(observer.mock.calls).toStrictEqual([["connecting"], ["disposed"]]);
		expect(laterObserver.mock.calls).toStrictEqual([["connecting"], ["disposed"]]);
		expect(delegate.sessionWillOpen).toHaveBeenCalledOnce();
		expect(delegate.sessionWillOpen.mock.lastCall?.[0].aborted).toBe(true);
		expect(delegate.sessionDidClose).toHaveBeenCalledOnce();
	});
});
