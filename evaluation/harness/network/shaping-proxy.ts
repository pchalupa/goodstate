import { once } from "node:events";
import { type AddressInfo, type Server, type Socket, connect, createServer } from "node:net";
import { performance } from "node:perf_hooks";

import { isObject } from "@goodstate/guards/is-object";

import type { NetworkProfile } from "./profiles";

/** A traffic direction: `up` is client→server, `down` is server→client. */
export type Direction = "up" | "down";

/** What a connection's first request line says it is for, or `unknown` before that line is seen. */
export type ConnectionKind = "event-stream" | "push" | "other" | "unknown";

/** Classifies a request line: `GET /sync` opens the event stream and `POST /sync` pushes. */
export function classifyRequestLine(requestLine: string): ConnectionKind {
	const [method, path] = requestLine.split(" ");
	const route = path?.split("?")[0];
	let kind: ConnectionKind = "other";

	if (route === "/sync") {
		if (method === "GET") kind = "event-stream";

		if (method === "POST") kind = "push";
	}

	return kind;
}

/** A chunk waiting for the shaped link. */
interface Segment {
	id: number;
	target: Socket;
	/** Bytes to forward, or `null` for a half close. */
	data: Buffer | null;
	arrivedAtMs: number;
}

/** A segment that has left the link and is propagating to its target. */
interface Flight {
	id: number;
	target: Socket;
	/** Bytes to deliver, or `null` for a half close. */
	data: Buffer | null;
	releaseAtMs: number;
}

/** One direction of the shaped link. */
interface Link {
	queue: Segment[];
	flights: Flight[];
	freeAtMs: number;
	lastReleaseAtMs: number;
	cancelWake: (() => void) | null;
	bytes: number;
}

const host = "127.0.0.1";
const segmentBytes = 1460;
const maxRequestLineBytes = 8_192;
const immediateThresholdMs = 1;
const bitsPerKilobit = 1024;
const directions: readonly Direction[] = ["up", "down"];
const unshaped: NetworkProfile = {
	name: "unshaped",
	oneWayDelayMs: 0,
	downKbps: null,
	upKbps: null,
	source: null,
	version: null,
};

const createLink = (): Link => ({
	queue: [],
	flights: [],
	freeAtMs: 0,
	lastReleaseAtMs: 0,
	cancelWake: null,
	bytes: 0,
});

/** Narrows a `server.address()` result to a TCP address. */
export const isAddressInfo = (address: string | AddressInfo | null): address is AddressInfo => isObject(address);

/** Splits a segment's data into the packets the link carries one after another. */
const piecesOf = (segment: Segment, kbps: number | null): Array<Buffer | null> => {
	const pieces: Array<Buffer | null> = [];

	if (segment.data === null || kbps === null || segment.data.length <= segmentBytes) {
		pieces.push(segment.data);
	} else {
		for (let offset = 0; offset < segment.data.length; offset += segmentBytes) {
			pieces.push(segment.data.subarray(offset, offset + segmentBytes));
		}
	}

	return pieces;
};

/** Calls `callback` asynchronously once `performance.now()` reaches `dueAtMs`, and returns a cancel function. */
const wake = (dueAtMs: number, callback: () => void): (() => void) => {
	let cancel = () => {};
	const step = (canYield: boolean, waited: boolean) => {
		const remainingMs = dueAtMs - performance.now();

		if (remainingMs <= 0 && waited) {
			callback();
		} else if (remainingMs < immediateThresholdMs && canYield) {
			const immediate = setImmediate(() => step(false, true));

			cancel = () => clearImmediate(immediate);
		} else {
			const timeout = setTimeout(() => step(canYield, true), Math.max(1, Math.floor(remainingMs / 2)));

			cancel = () => clearTimeout(timeout);
		}
	};

	step(true, false);

	return () => cancel();
};

/** Per-device TCP proxy that shapes delay, bandwidth, stalls and drops on every chunk and counts bytes. */
export class ShapingProxy {
	/** The local port clients connect to. */
	public readonly port: number;
	private readonly server: Server;
	private readonly upstreamPort: number;
	private readonly sockets = new Set<Socket>();
	private readonly links: Record<Direction, Link> = { up: createLink(), down: createLink() };
	private readonly connectionListeners = new Set<(atMs: number, id: number) => void>();
	private readonly dataListeners = new Set<(direction: Direction, chunk: Buffer, id: number) => void>();
	private readonly requestListeners = new Set<(id: number, requestLine: string, atMs: number) => void>();
	private readonly requests = new Map<number, Buffer | null>();
	private nextId = 0;
	private profile: NetworkProfile = unshaped;
	private paused = false;
	private cancelStall: (() => void) | null = null;
	private stalledUntilMs = 0;
	private stallWaiters: Array<() => void> = [];
	private readonly errors: unknown[] = [];

	private constructor(server: Server, port: number, upstreamPort: number) {
		this.server = server;
		this.port = port;
		this.upstreamPort = upstreamPort;
		server.on("connection", (client) => {
			const atMs = performance.now();
			const upstream = connect({ port: this.upstreamPort, host, allowHalfOpen: true });
			const id = this.nextId++;

			this.requests.set(id, Buffer.alloc(0));

			this.pair(id, client, upstream, "up");
			this.pair(id, upstream, client, "down");

			for (const listener of this.connectionListeners) this.notify(() => listener(atMs, id));
		});
	}

	/** Starts a proxy on a free local port that forwards to `upstreamPort`. */
	public static async start(upstreamPort: number): Promise<ShapingProxy> {
		const server = createServer({ allowHalfOpen: true });

		server.listen(0, host);
		await once(server, "listening");
		const address = server.address();
		let proxy: ShapingProxy;

		if (isAddressInfo(address)) {
			proxy = new ShapingProxy(server, address.port, upstreamPort);
		} else {
			throw new Error("Shaping proxy has no port");
		}

		return proxy;
	}

	/** Applies a profile to data that arrives from now on, including on open connections. */
	public setProfile(profile: NetworkProfile): void {
		this.profile = profile;
	}

	/** Holds forwarding in both directions for `ms` without closing sockets and resolves when forwarding resumes. */
	public stall(ms: number): Promise<void> {
		const untilMs = performance.now() + ms;

		return new Promise((resolve) => {
			this.stallWaiters.push(resolve);

			if (this.cancelStall === null || this.stalledUntilMs < untilMs) {
				this.stalledUntilMs = untilMs;
				this.cancelStall?.();
				this.cancelStall = wake(untilMs, () => {
					this.endStall();
					this.unhold();
				});
			}
		});
	}

	/** Holds forwarding in both directions until {@link ShapingProxy.resume}. */
	public pause(): void {
		this.paused = true;
	}

	/** Releases forwarding held by {@link ShapingProxy.pause}. */
	public resume(): void {
		this.paused = false;
		this.unhold();
	}

	/** Destroys all client and upstream sockets and discards data in transit. */
	public drop(): void {
		for (const socket of this.sockets) socket.destroy();

		for (const direction of directions) this.clearLink(direction);
	}

	/** Returns the bytes released client→server (`up`) and server→client (`down`). */
	public bytes(): { up: number; down: number } {
		return { up: this.links.up.bytes, down: this.links.down.bytes };
	}

	/** Delivers data in transit at once, then clears the profile, stall, pause and counters. */
	public reset(): void {
		this.profile = unshaped;
		this.paused = false;
		this.endStall();

		for (const direction of directions) {
			const link = this.links[direction];
			const pending = [...link.flights, ...link.queue];

			this.clearLink(direction);

			for (const entry of pending) this.deliver(direction, entry.id, entry.target, entry.data);

			link.bytes = 0;
		}
	}

	/** Destroys all sockets and stops listening. */
	public async close(): Promise<void> {
		this.endStall();
		this.drop();
		await new Promise<void>((resolve) => {
			this.server.close(() => resolve());
		});
	}

	/** Returns the errors that connection, request and data listeners threw, oldest first. */
	public listenerErrors(): readonly unknown[] {
		return [...this.errors];
	}

	/** Calls `listener` with the `performance.now()` time and the id of each accepted connection. */
	public onConnection(listener: (atMs: number, id: number) => void): () => void {
		this.connectionListeners.add(listener);

		return () => {
			this.connectionListeners.delete(listener);
		};
	}

	/** Calls `listener` with the `performance.now()` time once a connection's first request line is released upstream. */
	public onRequest(listener: (id: number, requestLine: string, atMs: number) => void): () => void {
		this.requestListeners.add(listener);

		return () => {
			this.requestListeners.delete(listener);
		};
	}

	/** Calls `listener` with each chunk as it is released in a direction, and the id of its connection. */
	public onData(listener: (direction: Direction, chunk: Buffer, id: number) => void): () => void {
		this.dataListeners.add(listener);

		return () => {
			this.dataListeners.delete(listener);
		};
	}

	/** Shapes everything `source` sends to `target` in `direction`. */
	private pair(id: number, source: Socket, target: Socket, direction: Direction): void {
		let readable = true;

		this.sockets.add(source);
		source.setNoDelay(true);
		source.on("data", (chunk: Buffer) => this.enqueue(id, direction, target, chunk));
		source.on("end", () => {
			readable = false;
			this.enqueue(id, direction, target, null);
		});
		source.on("error", () => target.destroy());
		source.on("close", () => {
			this.sockets.delete(source);

			if (direction === "up") this.requests.delete(id);

			if (readable) target.destroy();
		});
	}

	private enqueue(id: number, direction: Direction, target: Socket, data: Buffer | null): void {
		this.links[direction].queue.push({ id, target, data, arrivedAtMs: performance.now() });
		this.transmit(direction);
	}

	/** Moves queued segments onto the link: each leaves when the link is free and arrives one delay later. */
	private transmit(direction: Direction): void {
		if (this.isForwarding()) {
			const link = this.links[direction];
			let kbps = this.profile.downKbps;

			if (direction === "up") kbps = this.profile.upKbps;

			for (const segment of link.queue) {
				for (const piece of piecesOf(segment, kbps)) {
					let transmissionMs = 0;

					if (typeof kbps === "number" && piece) transmissionMs = (piece.length * 8 * 1000) / (kbps * bitsPerKilobit);

					link.freeAtMs = Math.max(segment.arrivedAtMs, link.freeAtMs) + transmissionMs;
					link.lastReleaseAtMs = Math.max(link.freeAtMs + this.profile.oneWayDelayMs, link.lastReleaseAtMs);
					link.flights.push({ id: segment.id, target: segment.target, data: piece, releaseAtMs: link.lastReleaseAtMs });
				}
			}

			link.queue = [];
			this.release(direction);
		}
	}

	/** Delivers every flight that is due and wakes again for the next one, never before it is due. */
	private release(direction: Direction): void {
		const link = this.links[direction];

		link.cancelWake?.();
		link.cancelWake = null;

		if (this.isForwarding()) {
			const now = performance.now();
			let next = link.flights.at(0);

			while (next && next.releaseAtMs <= now) {
				link.flights.shift();
				this.deliver(direction, next.id, next.target, next.data);
				next = link.flights.at(0);
			}

			if (next) link.cancelWake = wake(next.releaseAtMs, () => this.release(direction));
		}
	}

	private deliver(direction: Direction, id: number, target: Socket, data: Buffer | null): void {
		const deliverable = !target.destroyed && !target.writableEnded;

		if (deliverable) {
			if (data === null) target.end();
			else this.forward(direction, id, target, data);
		}
	}

	/** Writes `data` to `target`, counts it and tells the data and request listeners. */
	private forward(direction: Direction, id: number, target: Socket, data: Buffer): void {
		target.write(data);
		this.links[direction].bytes += data.length;

		for (const listener of this.dataListeners) this.notify(() => listener(direction, data, id));

		if (direction === "up") this.readRequestLine(id, data);
	}

	/** Buffers a connection's upstream bytes until its first line ends or reaches 8 KiB, then tells request listeners. */
	private readRequestLine(id: number, data: Buffer): void {
		const buffered = this.requests.get(id);

		if (buffered) {
			const text = Buffer.concat([buffered, data]);
			const end = text.indexOf("\r\n");

			if (end < 0 && text.length < maxRequestLineBytes) {
				this.requests.set(id, text);
			} else {
				let requestLine = text.toString("latin1", 0, maxRequestLineBytes);

				if (end >= 0) requestLine = text.toString("latin1", 0, end);

				const atMs = performance.now();

				this.requests.set(id, null);

				for (const listener of this.requestListeners) this.notify(() => listener(id, requestLine, atMs));
			}
		}
	}

	/** Runs a listener, keeping what it throws instead of letting it break forwarding. */
	private notify(call: () => void): void {
		try {
			call();
		} catch (error) {
			this.errors.push(error);
		}
	}

	private isForwarding(): boolean {
		return !this.paused && this.cancelStall === null;
	}

	private endStall(): void {
		this.cancelStall?.();
		this.cancelStall = null;
		const waiters = this.stallWaiters;

		this.stallWaiters = [];

		for (const resolve of waiters) resolve();
	}

	/** Restarts both directions after a hold, with the link free from now. */
	private unhold(): void {
		if (this.isForwarding()) {
			const now = performance.now();

			for (const direction of directions) {
				const link = this.links[direction];

				link.freeAtMs = Math.max(link.freeAtMs, now);
				this.transmit(direction);
			}
		}
	}

	private clearLink(direction: Direction): void {
		const link = this.links[direction];

		link.cancelWake?.();
		link.cancelWake = null;
		link.queue = [];
		link.flights = [];
		link.freeAtMs = 0;
		link.lastReleaseAtMs = 0;
	}
}
