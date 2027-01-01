import { once } from "node:events";
import { type Server, type Socket, connect, createServer } from "node:net";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ShapingProxy, isAddressInfo } from "./shaping-proxy";
import { waitForQuiet } from "./wait-for-quiet";

describe("waitForQuiet", () => {
	let echo: Server;
	let proxy: ShapingProxy;
	let client: Socket;

	beforeEach(async () => {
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
		client.destroy();
		await proxy.close();
		await new Promise((resolve) => echo.close(resolve));
	});

	it("resolves once no bytes have passed for the quiet period", async () => {
		const started = performance.now();

		await waitForQuiet(proxy, 50);

		expect(performance.now() - started).toBeGreaterThanOrEqual(49);
	});

	it("waits until traffic has stopped for the quiet period", async () => {
		let lastChunkAt = performance.now();

		proxy.onData(() => {
			lastChunkAt = performance.now();
		});

		const quiet = waitForQuiet(proxy, 80);

		for (let index = 0; index < 5; index++) {
			client.write("ping");
			await sleep(40);
		}

		await quiet;

		expect(proxy.bytes().down).toBe(20);
		expect(performance.now() - lastChunkAt).toBeGreaterThanOrEqual(78);
	});

	it("rejects when traffic does not go quiet within the maximum wait", async () => {
		const traffic = setInterval(() => client.write("ping"), 10);

		try {
			await expect(waitForQuiet(proxy, 100, 300)).rejects.toThrow("did not go quiet for 100 ms within 300 ms");
		} finally {
			clearInterval(traffic);
		}
	});
});
