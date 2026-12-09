import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { schema } from "example-schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { reconnectWithBackoff } from "./reconnect-with-backoff";

/** Fails to open while the server is down and rejects sends while they fail. */
class ServerConnector implements Connector {
	public delegate?: ConnectorDelegate;
	public up = false;
	public rejecting = false;
	public readonly open = vi.fn<Connector["open"]>(async () => {
		if (!this.up) throw new Error("Server is down");
	});
	public readonly send = vi.fn<Connector["send"]>(async () => {
		if (this.rejecting) throw new Error("Push failed");
	});
	public readonly close = vi.fn<Connector["close"]>();
}

const setup = () => {
	const connector = new ServerConnector();
	const store = new Store(schema);
	const engine = new SyncEngine(store, connector);
	const stop = reconnectWithBackoff(engine, { initialDelay: 1_000, maxDelay: 4_000 });

	return { connector, store, engine, stop };
};

const addUser = (store: Store<typeof schema>, name: string) =>
	store.mutate((state) => {
		state.users.push({ id: name, name, passkeys: [] });
	});

describe("reconnectWithBackoff", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.spyOn(Math, "random").mockReturnValue(1);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("reconnects a disconnected engine after the initial delay", async () => {
		const { connector, engine } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(999);

		expect(connector.open).toHaveBeenCalledTimes(1);

		await vi.advanceTimersByTimeAsync(1);

		expect(connector.open).toHaveBeenCalledTimes(2);
	});

	it("doubles the delay after each failed attempt up to the maximum", async () => {
		const { connector, engine } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(1_000 + 2_000 + 4_000);

		expect(connector.open).toHaveBeenCalledTimes(4);

		await vi.advanceTimersByTimeAsync(4_000);

		expect(connector.open).toHaveBeenCalledTimes(5);
	});

	it("connects and pushes once the server is back", async () => {
		const { connector, engine } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(0);
		connector.up = true;
		await vi.advanceTimersByTimeAsync(1_000);

		expect(engine.connected).toBe(true);
		expect(connector.send).toHaveBeenCalledTimes(1);
	});

	it("reconnects and pushes the full state after a push is rejected", async () => {
		const { connector, store, engine } = setup();

		connector.up = true;
		engine.connect();
		await vi.advanceTimersByTimeAsync(0);
		connector.rejecting = true;
		addUser(store, "Offline");
		await vi.advanceTimersByTimeAsync(0);
		connector.rejecting = false;
		await vi.advanceTimersByTimeAsync(1_000);

		expect(connector.open).toHaveBeenCalledTimes(2);
		expect(connector.send).toHaveBeenLastCalledWith(store.encode().data);
		expect(engine.connected).toBe(true);
	});

	it("backs off while every push is rejected", async () => {
		const { connector, engine } = setup();

		connector.up = true;
		connector.rejecting = true;
		engine.connect();
		await vi.advanceTimersByTimeAsync(1_000 + 2_000);

		expect(connector.open).toHaveBeenCalledTimes(3);

		await vi.advanceTimersByTimeAsync(3_999);

		expect(connector.open).toHaveBeenCalledTimes(3);
	});

	it("starts over from the initial delay once a connection stays up", async () => {
		const { connector, engine } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(1_000 + 2_000);
		connector.up = true;
		await vi.advanceTimersByTimeAsync(4_000 + 4_000);
		connector.up = false;
		connector.delegate?.connectorDidClose();
		await vi.advanceTimersByTimeAsync(1_000);

		expect(connector.open).toHaveBeenCalledTimes(5);
	});

	it("cancels a pending reconnect when another one starts", async () => {
		const { connector, engine } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(0);
		connector.up = true;
		engine.reconnect();
		await vi.advanceTimersByTimeAsync(10_000);

		expect(connector.open).toHaveBeenCalledTimes(2);
		expect(engine.connected).toBe(true);
	});

	it("stops reconnecting once stopped", async () => {
		const { connector, engine, stop } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(0);
		stop();
		await vi.advanceTimersByTimeAsync(10_000);

		expect(connector.open).toHaveBeenCalledTimes(1);
	});
});
