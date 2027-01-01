import { once } from "node:events";
import { type Server, type Socket, connect, createServer } from "node:net";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ShapingProxy, isAddressInfo } from "./shaping-proxy";
import { waitForQuiet } from "./wait-for-quiet";

describe("waitForQuiet", () => {
	let echo: Server;
	let proxy: ShapingProxy;
	let client: Socket;

	const sendTraffic = async (gapMs: number): Promise<void> => {
		for (let index = 0; index < 5; index++) {
			client.write("ping");
			await once(client, "data");
			await vi.advanceTimersByTimeAsync(gapMs);
		}
	};

	beforeEach(async () => {
		vi.useFakeTimers();

		echo = createServer((socket) => {
			socket.on("error", () => {});
			socket.pipe(socket);
		});
		echo.listen(0, "127.0.0.1");
		await once(echo, "listening");

		const address = echo.address();

		if (isAddressInfo(address)) {
			proxy = await ShapingProxy.start(address.port);
		} else {
			throw new Error("Echo server has no port");
		}

		client = connect(proxy.port, "127.0.0.1");
		client.on("error", () => {});
		await once(client, "connect");
	});

	afterEach(async () => {
		vi.useRealTimers();
		client.destroy();
		await proxy.close();
		await new Promise((resolve) => echo.close(resolve));
	});

	it("resolves once no bytes have passed for the quiet period", async () => {
		const resolved = vi.fn();

		waitForQuiet(proxy, 50).then(resolved);
		await vi.advanceTimersByTimeAsync(49);

		expect(resolved).not.toHaveBeenCalled();

		await vi.advanceTimersByTimeAsync(1);

		expect(resolved).toHaveBeenCalledOnce();
	});

	it("waits until traffic has stopped for the quiet period", async () => {
		const resolved = vi.fn();

		waitForQuiet(proxy, 80).then(resolved);
		await sendTraffic(79);

		expect(proxy.bytes().down).toBe(20);
		expect(resolved).not.toHaveBeenCalled();

		await vi.advanceTimersByTimeAsync(1);

		expect(resolved).toHaveBeenCalledOnce();
	});

	it("rejects when traffic does not go quiet within the maximum wait", async () => {
		const traffic = sendTraffic(99);

		await expect(waitForQuiet(proxy, 100, 300)).rejects.toThrow("did not go quiet for 100 ms within 300 ms");
		await traffic;
	});
});
