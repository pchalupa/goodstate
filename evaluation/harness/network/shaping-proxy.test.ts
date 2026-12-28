import { once } from "node:events";
import { type Server, type Socket, connect, createServer } from "node:net";
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { type NetworkProfile, profiles } from "./profiles";
import { type Direction, ShapingProxy, classifyRequestLine, isAddressInfo } from "./shaping-proxy";

const profile = (overrides: Partial<NetworkProfile>): NetworkProfile => ({
	name: "test",
	oneWayDelayMs: 0,
	downKbps: null,
	upKbps: null,
	source: null,
	version: null,
	...overrides,
});

let echo: Server;
let upstreamSockets: Socket[];
let proxy: ShapingProxy;
let clients: Socket[];

const open = async (): Promise<Socket> => {
	const socket = connect(proxy.port, "127.0.0.1");

	socket.setNoDelay(true);
	socket.on("error", () => {});
	clients.push(socket);
	await once(socket, "connect");

	return socket;
};

const receive = (socket: Socket, length: number): Promise<Buffer> =>
	new Promise((resolve) => {
		const chunks: Buffer[] = [];
		let received = 0;
		const onData = (chunk: Buffer) => {
			chunks.push(chunk);
			received += chunk.length;

			if (received >= length) {
				socket.off("data", onData);
				resolve(Buffer.concat(chunks));
			}
		};

		socket.on("data", onData);
	});

const roundTrip = async (socket: Socket, payload: Buffer): Promise<number> => {
	const started = performance.now();
	const echoed = receive(socket, payload.length);

	socket.write(payload);
	expect(await echoed).toStrictEqual(payload);

	return performance.now() - started;
};

const within = <T>(promise: Promise<T>, ms: number): Promise<boolean> =>
	Promise.race([promise.then(() => true), sleep(ms).then(() => false)]);

describe("ShapingProxy", () => {
	beforeEach(async () => {
		upstreamSockets = [];
		clients = [];
		echo = createServer((socket) => {
			upstreamSockets.push(socket);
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
	});

	afterEach(async () => {
		for (const client of clients) client.destroy();

		await proxy.close();
		echo.close();
	});

	it("forwards bytes and counts them per direction", async () => {
		const socket = await open();

		await roundTrip(socket, Buffer.alloc(1000, 1));
		expect(proxy.bytes()).toStrictEqual({ up: 1000, down: 1000 });
	});

	it("delays each chunk by the one-way delay in each direction", async () => {
		const socket = await open();

		await roundTrip(socket, Buffer.from("warm"));
		proxy.setProfile(profile({ oneWayDelayMs: 50 }));
		expect(await roundTrip(socket, Buffer.from("first"))).toBeGreaterThanOrEqual(100);
		expect(await roundTrip(socket, Buffer.from("second"))).toBeGreaterThanOrEqual(100);
	});

	it("limits bandwidth upstream, holding the data on its way up", async () => {
		proxy.setProfile(profile({ upKbps: 800 }));
		const socket = await open();
		const payload = Buffer.alloc(100_000, 2);
		const started = performance.now();
		const echoed = receive(socket, payload.length);

		socket.write(payload);
		await sleep(300);
		expect(proxy.bytes().up).toBeLessThan(payload.length);
		expect(await echoed).toStrictEqual(payload);

		const elapsed = performance.now() - started;

		expect(elapsed).toBeGreaterThanOrEqual(976);
		expect(elapsed).toBeLessThan(1250);
	});

	it("limits bandwidth downstream on an open connection", async () => {
		const socket = await open();

		await roundTrip(socket, Buffer.from("warm"));
		proxy.setProfile(profile({ downKbps: 800 }));
		const elapsed = await roundTrip(socket, Buffer.alloc(50_000, 3));

		expect(elapsed).toBeGreaterThanOrEqual(488);
		expect(elapsed).toBeLessThan(750);
	});

	it("stall holds data without closing the socket", async () => {
		const socket = await open();
		let closed = false;

		socket.on("close", () => {
			closed = true;
		});
		const started = performance.now();
		const stalled = proxy.stall(500);
		const echoed = receive(socket, 5);

		socket.write("stall");
		expect(await within(echoed, 400)).toBe(false);
		await stalled;
		expect((await echoed).toString()).toBe("stall");
		expect(performance.now() - started).toBeGreaterThanOrEqual(500);
		expect(closed).toBe(false);
		expect(socket.destroyed).toBe(false);
	});

	it("pause holds data until resume", async () => {
		const socket = await open();

		proxy.pause();
		const echoed = receive(socket, 5);

		socket.write("pause");
		expect(await within(echoed, 200)).toBe(false);
		proxy.resume();
		expect((await echoed).toString()).toBe("pause");
	});

	it("drop closes sockets", async () => {
		const socket = await open();

		await roundTrip(socket, Buffer.from("warm"));
		const closed = once(socket, "close");

		proxy.drop();
		await closed;
		expect(socket.destroyed).toBe(true);
		await sleep(20);
		expect(upstreamSockets.every((upstream) => upstream.destroyed)).toBe(true);
	});

	it("reset clears profile, stall, pause and counters", async () => {
		const socket = await open();

		proxy.setProfile(profile({ oneWayDelayMs: 300, upKbps: 100, downKbps: 100 }));
		await roundTrip(socket, Buffer.from("slow"));
		const stalled = proxy.stall(60_000);

		proxy.pause();
		const leftover = receive(socket, 1000);

		socket.write(Buffer.alloc(1000, 4));
		await sleep(50);
		proxy.reset();
		expect(proxy.bytes()).toStrictEqual({ up: 0, down: 0 });
		expect(await within(stalled, 20)).toBe(true);
		expect(await within(leftover, 20)).toBe(true);
		expect(await roundTrip(socket, Buffer.from("fast"))).toBeLessThan(20);
	});

	it("reports each released chunk per direction", async () => {
		const socket = await open();
		const seen: Array<{ direction: Direction; chunk: Buffer; atMs: number }> = [];
		const unsubscribe = proxy.onData((direction, chunk) => {
			seen.push({ direction, chunk, atMs: performance.now() });
		});

		proxy.setProfile(profile({ oneWayDelayMs: 50 }));
		const written = performance.now();

		await roundTrip(socket, Buffer.from("payload"));
		const joined = (direction: Direction) =>
			Buffer.concat(seen.filter((entry) => entry.direction === direction).map((entry) => entry.chunk)).toString();

		expect(joined("up")).toBe("payload");
		expect(joined("down")).toBe("payload");
		expect(Math.min(...seen.map((entry) => entry.atMs)) - written).toBeGreaterThanOrEqual(50);
		unsubscribe();
		await roundTrip(socket, Buffer.from("more"));
		expect(joined("up")).toBe("payload");
	});

	it("reports each connection with its time", async () => {
		const times: number[] = [];
		const unsubscribe = proxy.onConnection((atMs) => {
			times.push(atMs);
		});
		const before = performance.now();

		await roundTrip(await open(), Buffer.from("one"));
		const after = performance.now();

		unsubscribe();
		await roundTrip(await open(), Buffer.from("two"));
		expect(times).toHaveLength(1);
		expect(times[0]).toBeGreaterThanOrEqual(before);
		expect(times[0]).toBeLessThanOrEqual(after);
	});

	it("gives each connection an id shared by its data and request", async () => {
		const ids: number[] = [];
		const requests: Array<{ id: number; requestLine: string }> = [];
		const dataIds = new Set<number>();

		proxy.onConnection((_atMs, id) => {
			ids.push(id);
		});
		proxy.onRequest((id, requestLine) => {
			requests.push({ id, requestLine });
		});
		proxy.onData((_direction, _chunk, id) => {
			dataIds.add(id);
		});

		const first = await open();
		const second = await open();

		await roundTrip(first, Buffer.from("GET /sync?x=1 HTTP/1.1\r\nHost: a\r\n\r\n"));
		await roundTrip(second, Buffer.from("POST /sync HTTP/1.1\r\n\r\n"));
		await roundTrip(first, Buffer.from("POST /sync HTTP/1.1\r\n\r\n"));

		expect(new Set(ids).size).toBe(2);
		expect([...dataIds].toSorted()).toStrictEqual([...ids].toSorted());
		expect(requests).toStrictEqual([
			{ id: ids[0], requestLine: "GET /sync?x=1 HTTP/1.1" },
			{ id: ids[1], requestLine: "POST /sync HTTP/1.1" },
		]);
	});

	it("reports a request line written in two chunks once, whole", async () => {
		const requests: string[] = [];

		proxy.onRequest((_id, requestLine) => {
			requests.push(requestLine);
		});

		const socket = await open();

		socket.write("GET /sy");
		await sleep(50);
		expect(requests).toStrictEqual([]);
		socket.write("nc HTTP/1.1\r\nHost: a\r\n\r\n");
		await sleep(50);
		socket.write("POST /sync HTTP/1.1\r\n\r\n");
		await sleep(50);
		expect(requests).toStrictEqual(["GET /sync HTTP/1.1"]);
		expect(classifyRequestLine(requests[0] ?? "")).toBe("event-stream");
	});

	it("reads the request line from what the client sent, not from the answer", async () => {
		const answering = createServer((socket) => {
			socket.on("error", () => {});
			socket.once("data", () => socket.end("HTTP/1.1 204 No Content\r\n\r\n"));
		});

		answering.listen(0, "127.0.0.1");
		await once(answering, "listening");

		const address = answering.address();

		if (!isAddressInfo(address)) throw new Error("Answering server has no port");

		const answered = await ShapingProxy.start(address.port);
		const requests: string[] = [];

		answered.onRequest((_id, requestLine) => {
			requests.push(requestLine);
		});

		const socket = connect(answered.port, "127.0.0.1");
		const ended = once(socket, "end");

		clients.push(socket);
		socket.on("error", () => {});
		socket.resume();
		socket.write("POST /sync HTTP/1.1\r\n\r\n");
		await ended;
		await answered.close();
		answering.close();

		expect(requests).toStrictEqual(["POST /sync HTTP/1.1"]);
	});

	it("reports an over-long first line as it is without waiting for a CRLF", async () => {
		const requests: string[] = [];

		proxy.onRequest((_id, requestLine) => {
			requests.push(requestLine);
		});
		await roundTrip(await open(), Buffer.alloc(9_000, "x"));
		expect(requests).toHaveLength(1);
		expect(classifyRequestLine(requests[0] ?? "")).toBe("other");
	});

	it("classifies a connection by its first request line", () => {
		expect(classifyRequestLine("GET /sync HTTP/1.1")).toBe("event-stream");
		expect(classifyRequestLine("GET /sync?since=1 HTTP/1.1")).toBe("event-stream");
		expect(classifyRequestLine("POST /sync HTTP/1.1")).toBe("push");
		expect(classifyRequestLine("OPTIONS /sync HTTP/1.1")).toBe("other");
		expect(classifyRequestLine("GET /health HTTP/1.1")).toBe("other");
		expect(classifyRequestLine("")).toBe("other");
	});

	it("keeps order across a stall", async () => {
		proxy.setProfile(profile({ oneWayDelayMs: 50 }));
		const socket = await open();
		const echoed = receive(socket, "before-during-after".length);

		socket.write("before-");
		const stalled = proxy.stall(200);

		await sleep(20);
		socket.write("during-");
		await stalled;
		socket.write("after");
		expect((await echoed).toString()).toBe("before-during-after");
	});

	it("keeps a small chunk behind a large one on a limited link", async () => {
		proxy.setProfile(profile({ upKbps: 800 }));
		const socket = await open();
		const large = Buffer.alloc(20_000, "L");
		const echoed = receive(socket, large.length + "small".length);

		socket.write(large);
		await sleep(5);
		socket.write("small");
		expect((await echoed).toString()).toBe(`${large.toString()}small`);
	});

	it("keeps delivering when a listener throws and exposes the error", async () => {
		const socket = await open();
		const failure = new Error("listener failed");
		const seen: Direction[] = [];

		proxy.onData(() => {
			throw failure;
		});
		proxy.onData((direction) => {
			seen.push(direction);
		});
		await roundTrip(socket, Buffer.from("guarded"));
		expect(seen).toStrictEqual(["up", "down"]);
		expect(proxy.listenerErrors()).toStrictEqual([failure, failure]);
		expect(await roundTrip(socket, Buffer.from("again"))).toBeLessThan(20);
	});

	it("forwards a half close after the data before it", async () => {
		proxy.setProfile(profile({ oneWayDelayMs: 50 }));
		const socket = await open();
		const echoed = receive(socket, 3);
		const ended = once(socket, "end");

		socket.end("end");
		expect((await echoed).toString()).toBe("end");
		await ended;
	});
});

describe("profiles", () => {
	it("starts with loopback", () => {
		expect(profiles[0]).toStrictEqual(profile({ name: "loopback" }));
	});

	it("profiles carry their source", () => {
		const presets = profiles.slice(1);

		expect(presets).toHaveLength(3);

		for (const preset of presets) {
			expect(preset.source).not.toBeNull();
			expect(preset.version).not.toBeNull();
		}
	});

	it("orders presets from fast to slow", () => {
		const delays = profiles.map((entry) => entry.oneWayDelayMs);

		expect(delays).toStrictEqual(delays.toSorted((a, b) => a - b));
	});
});
