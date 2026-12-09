import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import type { Connector, ConnectorDelegate } from "@goodstate/sync-engine/connector";
import { schema } from "example-schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { retryWithBackoff } from "./retry-with-backoff";

/** Fails to open until the server is up. */
class ServerConnector implements Connector {
	public delegate?: ConnectorDelegate;
	public up = false;
	public readonly open = vi.fn<Connector["open"]>(async () => {
		if (!this.up) throw new Error("Server is down");
	});
	public readonly send = vi.fn<Connector["send"]>(async () => {});
	public readonly close = vi.fn<Connector["close"]>();
}

const setup = () => {
	const connector = new ServerConnector();
	const engine = new SyncEngine(new Store(schema), connector);
	const stop = retryWithBackoff(engine, { initialDelay: 1_000, maxDelay: 4_000 });

	return { connector, engine, stop };
};

describe("retryWithBackoff", () => {
	beforeEach(() => {
		vi.useFakeTimers();
		vi.spyOn(Math, "random").mockReturnValue(1);
	});

	afterEach(() => {
		vi.useRealTimers();
		vi.restoreAllMocks();
	});

	it("retries a disconnected engine after the initial delay", async () => {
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

	it("starts over from the initial delay after connecting", async () => {
		const { connector, engine } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(1_000 + 2_000);
		connector.up = true;
		await vi.advanceTimersByTimeAsync(4_000);
		connector.up = false;
		connector.delegate?.connectorDidClose();
		await vi.advanceTimersByTimeAsync(1_000);

		expect(connector.open).toHaveBeenCalledTimes(5);
	});

	it("stops retrying once stopped", async () => {
		const { connector, engine, stop } = setup();

		engine.connect();
		await vi.advanceTimersByTimeAsync(0);
		stop();
		await vi.advanceTimersByTimeAsync(10_000);

		expect(connector.open).toHaveBeenCalledTimes(1);
	});
});
