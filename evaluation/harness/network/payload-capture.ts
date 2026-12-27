import { constants, gunzipSync } from "node:zlib";

import { isString } from "@goodstate/guards/is-string";

import type { ShapingProxy } from "./shaping-proxy.ts";

const headerEnd = Buffer.from("\r\n\r\n");
const heartbeat = ": ping\n\n";
const partialFlush = { finishFlush: constants.Z_SYNC_FLUSH };

/** An HTTP message split into its head and body. */
export interface HttpMessage {
	/** Start line and header lines, without the blank line that ends them. */
	head: string;
	/** Header values keyed by lower-case name. */
	headers: Map<string, string>;
	body: Buffer;
	/** Offset of the message's first byte in the parsed stream. */
	wireStart: number;
	/** Bytes the message took on the wire, head included. */
	wireBytes: number;
}

/** A span of a body and the wire bytes that carried it. */
interface Chunk {
	start: number;
	end: number;
	/** Offset of the chunk's first byte in the parsed stream. */
	wireStart: number;
	/** Bytes the chunk took on the wire, framing included. */
	wireBytes: number;
}

/** Parses header lines after the first line into a map keyed by lower-case name. */
function parseHeaders(head: string): Map<string, string> {
	const headers = new Map<string, string>();

	for (const line of head.split("\r\n").slice(1)) {
		const separator = line.indexOf(":");

		if (separator > 0) headers.set(line.slice(0, separator).trim().toLowerCase(), line.slice(separator + 1).trim());
	}

	return headers;
}

/** The result of decoding HTTP chunked transfer framing. */
export interface ChunkedBody {
	body: Buffer;
	chunks: Chunk[];
	/** Wire bytes up to the end of the last complete chunk or of the terminating chunk. */
	consumed: number;
	/** Whether the zero-size terminating chunk was read. */
	finished: boolean;
}

/** Reads the chunk size on the line from `offset` to `lineEnd`, or `NaN` when there is no complete line. */
function chunkSize(wire: Buffer, offset: number, lineEnd: number): number {
	let size = Number.NaN;

	if (lineEnd >= 0) size = Number.parseInt(wire.toString("latin1", offset, lineEnd).split(";")[0] ?? "", 16);

	return size;
}

/** Decodes HTTP chunked transfer framing up to the terminating chunk or the first incomplete one. */
export function decodeChunked(wire: Buffer, wireOffset = 0): ChunkedBody {
	const parts: Buffer[] = [];
	const chunks: Chunk[] = [];
	let offset = 0;
	let bodyLength = 0;
	let finished = false;
	let reading = true;

	while (reading) {
		const lineEnd = wire.indexOf("\r\n", offset);
		const size = chunkSize(wire, offset, lineEnd);
		const start = lineEnd + 2;

		if (size === 0) {
			offset = Math.min(lineEnd + 4, wire.length);
			finished = true;
			reading = false;
		} else if (Number.isInteger(size) && start + size + 2 <= wire.length) {
			parts.push(wire.subarray(start, start + size));
			chunks.push({
				start: bodyLength,
				end: bodyLength + size,
				wireStart: wireOffset + offset,
				wireBytes: start + size + 2 - offset,
			});
			bodyLength += size;
			offset = start + size + 2;
		} else {
			reading = false;
		}
	}

	return { body: Buffer.concat(parts), chunks, consumed: offset, finished };
}

/** A response in a server-to-client stream, or bytes that continue a chunked body from before the capture. */
export interface ResponseSegment {
	/** Header values keyed by lower-case name, or `null` for a continuation. */
	headers: Map<string, string> | null;
	/** Status code, or `null` for a continuation. */
	status: number | null;
	/** Body without its chunk framing, still content-encoded. */
	body: Buffer;
	chunks: Chunk[];
	/** Offset of the segment's first byte in the parsed stream. */
	wireStart: number;
	/** Bytes the segment took on the wire, head and framing included. */
	wireBytes: number;
}

/** A response parsed from the start of a byte stream. */
interface ParsedResponse {
	segment: ResponseSegment;
	/** Whether its body ends within the stream, so another response can follow. */
	complete: boolean;
}

/** Parses a response whose head ends at `end` in `rest`, which starts at `offset` on the wire. */
function parseHeadedResponse(rest: Buffer, offset: number, end: number): ParsedResponse {
	const headers = parseHeaders(rest.toString("latin1", 0, end));
	const start = end + headerEnd.length;
	const status = Number(rest.toString("latin1", 9, 12));
	let parsed: ParsedResponse;

	if (headers.get("transfer-encoding")?.toLowerCase().includes("chunked")) {
		const chunked = decodeChunked(rest.subarray(start), offset + start);

		parsed = {
			segment: {
				headers,
				status,
				body: chunked.body,
				chunks: chunked.chunks,
				wireStart: offset,
				wireBytes: start + chunked.consumed,
			},
			complete: chunked.finished,
		};
	} else {
		let length = Number(headers.get("content-length") ?? "0");

		if (status === 204 || status === 304) length = 0;

		parsed = {
			segment: {
				headers,
				status,
				body: rest.subarray(start, start + length),
				chunks: [{ start: 0, end: length, wireStart: offset + start, wireBytes: length }],
				wireStart: offset,
				wireBytes: start + length,
			},
			complete: true,
		};
	}

	return parsed;
}

/** Parses the response that starts `rest`, at `offset` on the wire, or returns `null` when its head is incomplete. */
function parseResponse(rest: Buffer, offset: number): ParsedResponse | null {
	let parsed: ParsedResponse | null = null;

	if (rest.toString("latin1", 0, 5).startsWith("HTTP/")) {
		const end = rest.indexOf(headerEnd);

		if (end >= 0) parsed = parseHeadedResponse(rest, offset, end);
	} else {
		const chunked = decodeChunked(rest, offset);

		parsed = {
			segment: {
				headers: null,
				status: null,
				body: chunked.body,
				chunks: chunked.chunks,
				wireStart: offset,
				wireBytes: chunked.consumed,
			},
			complete: chunked.finished,
		};
	}

	return parsed;
}

/** Splits a server-to-client byte stream into responses, up to an unfinished chunked body or an incomplete head. */
export function parseResponses(wire: Buffer): ResponseSegment[] {
	const segments: ResponseSegment[] = [];
	let offset = 0;
	let reading = true;

	while (reading && offset < wire.length) {
		const parsed = parseResponse(wire.subarray(offset), offset);

		if (parsed) {
			segments.push(parsed.segment);
			offset += parsed.segment.wireBytes;
			reading = parsed.complete;
		} else {
			reading = false;
		}
	}

	return segments;
}

/** Splits a client-to-server byte stream into requests with content-length bodies. */
export function parseRequests(wire: Buffer): HttpMessage[] {
	const requests: HttpMessage[] = [];
	let offset = 0;
	let end = wire.indexOf(headerEnd, offset);

	while (offset < wire.length && end >= 0) {
		const head = wire.toString("latin1", offset, end);
		const headers = parseHeaders(head);

		if (headers.has("transfer-encoding")) throw new Error("Chunked request bodies are not supported");

		const length = Number(headers.get("content-length") ?? "0");
		const start = end + headerEnd.length;

		if (start + length > wire.length) throw new Error("Request body is incomplete");

		requests.push({
			head,
			headers,
			body: wire.subarray(start, start + length),
			wireStart: offset,
			wireBytes: start + length - offset,
		});
		offset = start + length;
		end = wire.indexOf(headerEnd, offset);
	}

	return requests;
}

/** A server-sent event and the span of the body it occupies. */
export interface SseFrame {
	event: string;
	/** Payload of its `data:` lines, joined by newlines. */
	data: Buffer;
	start: number;
	end: number;
}

/** Returns each complete named event in a server-sent events body, skipping comments such as heartbeats. */
export function parseFrames(body: Buffer): SseFrame[] {
	const frames: SseFrame[] = [];
	let offset = 0;
	let end = body.indexOf("\n\n", offset);

	while (end >= 0) {
		const lines = body.toString("utf8", offset, end).split("\n");
		const data = lines.filter((line) => line.startsWith("data:")).map((line) => line.slice(5).replace(/^ /, ""));
		const event = lines
			.find((line) => line.startsWith("event:"))
			?.slice(6)
			.trim();

		if (isString(event)) {
			frames.push({ event, data: Buffer.from(data.join("\n"), "utf8"), start: offset, end: end + 2 });
		}

		offset = end + 2;
		end = body.indexOf("\n\n", offset);
	}

	return frames;
}

/** Decodes a message body by its `Content-Encoding`, including an open gzip stream as far as it was flushed. */
export function decodeBody(body: Buffer, encoding: string | null): Buffer {
	let decoded: Buffer;

	if (encoding === null || encoding === "identity") {
		decoded = body;
	} else if (encoding === "gzip") {
		decoded = gunzipSync(body, partialFlush);
	} else {
		throw new Error(`Unsupported content encoding ${encoding}`);
	}

	return decoded;
}

/** A chunked body decoded by its content encoding. */
export interface DecodedStream {
	body: Buffer;
	/** Wire chunks from the first one asked for, each with the span of decoded bytes it produced. */
	chunks: Chunk[];
}

/** Decodes a chunked body and maps its chunks from `firstChunk` on to the spans of decoded bytes they produced. */
export function decodeStream(segment: ResponseSegment, encoding: string | null, firstChunk: number): DecodedStream {
	const body = decodeBody(segment.body, encoding);
	let chunks: Chunk[];

	if (encoding === null || encoding === "identity") {
		chunks = segment.chunks.slice(firstChunk);
	} else {
		chunks = decodedChunks(segment, encoding, firstChunk);
	}

	return { body, chunks };
}

/** Maps the chunks of an encoded body from `firstChunk` on to the spans of decoded bytes they produced. */
function decodedChunks(segment: ResponseSegment, encoding: string, firstChunk: number): Chunk[] {
	const decodedLength = (index: number): number => {
		let length = 0;

		if (index >= 0) {
			const end = segment.chunks[index]?.end ?? 0;

			length = decodeBody(segment.body.subarray(0, end), encoding).length;
		}

		return length;
	};
	const chunks: Chunk[] = [];
	let start = decodedLength(firstChunk - 1);

	for (let index = firstChunk; index < segment.chunks.length; index += 1) {
		const chunk = segment.chunks[index];

		if (chunk) {
			const end = decodedLength(index);

			chunks.push({ start, end, wireStart: chunk.wireStart, wireBytes: chunk.wireBytes });
			start = end;
		}
	}

	return chunks;
}

/** The bytes one connection carried in each direction since the capture started. */
interface Connection {
	up: Buffer[];
	down: Buffer[];
	upLength: number;
	downLength: number;
	/** Offset in the `up` bytes where the window starts. */
	upMark: number;
	/** Offset in the `down` bytes where the window starts. */
	downMark: number;
	/** Whether the first bytes captured were a request line, so both directions parse from a message boundary. */
	aligned: boolean;
}

/** What one device's proxy carried since the last {@link PayloadCapture.mark}. */
export interface PayloadWindow {
	/** Decoded body of each push. */
	pushBodies: Buffer[];
	pushWireBodyBytes: number[];
	/** `Content-Encoding` of each push, or `null` for none. */
	pushEncodings: Array<string | null>;
	pushRequestWireBytes: number;
	pushResponseWireBytes: number;
	heartbeatWireBytes: number;
	/** Decoded `data` of each `entries` event. */
	entriesFrames: Buffer[];
	/** Number of `snapshot` events. */
	snapshotFrames: number;
	/** Wire bytes of the chunks that carried an `entries` event. */
	entriesWireBytes: number;
	/** `Content-Encoding` of the stream that carried each `entries` event, or `null` for none. */
	frameEncodings: Array<string | null>;
	parsedUpBytes: number;
	parsedDownBytes: number;
}

/** Per-connection capture of every byte a proxy forwards, so a window of traffic can be decoded afterwards. */
export class PayloadCapture {
	private readonly connections = new Map<number, Connection>();
	private readonly stop: () => void;

	constructor(proxy: ShapingProxy) {
		this.stop = proxy.onData((direction, chunk, id) => {
			let connection = this.connections.get(id);

			if (connection === undefined) {
				connection = { up: [], down: [], upLength: 0, downLength: 0, upMark: 0, downMark: 0, aligned: false };
				this.connections.set(id, connection);
			}

			if (connection.up.length === 0 && connection.down.length === 0) {
				connection.aligned = direction === "up" && /^[A-Z]+ \S+ HTTP\//.test(chunk.toString("latin1", 0, 64));
			}

			connection[direction].push(chunk);

			if (direction === "up") connection.upLength += chunk.length;
			else connection.downLength += chunk.length;
		});
	}

	/** Starts the window after the bytes seen so far, to be called when every connection is between messages. */
	public mark(): void {
		for (const connection of this.connections.values()) {
			connection.upMark = connection.upLength;
			connection.downMark = connection.downLength;
		}
	}

	/** Decodes the window, throwing when a connection opened before the capture carried bytes in it. */
	public window(): PayloadWindow {
		const window: PayloadWindow = {
			pushBodies: [],
			pushWireBodyBytes: [],
			pushEncodings: [],
			pushRequestWireBytes: 0,
			pushResponseWireBytes: 0,
			heartbeatWireBytes: 0,
			entriesFrames: [],
			snapshotFrames: 0,
			entriesWireBytes: 0,
			frameEncodings: [],
			parsedUpBytes: 0,
			parsedDownBytes: 0,
		};

		for (const connection of this.connections.values()) {
			if (connection.aligned) {
				this.readConnection(connection, window);
			} else if (connection.upLength > connection.upMark || connection.downLength > connection.downMark) {
				throw new Error("A connection opened before the capture carried bytes in the window");
			}
		}

		return window;
	}

	/** Stops listening. */
	public dispose(): void {
		this.stop();
	}

	/** Adds a connection's requests and responses after its marks to `window`. */
	private readConnection(connection: Connection, window: PayloadWindow): void {
		const requests = parseRequests(Buffer.concat(connection.up));
		const responses = parseResponses(Buffer.concat(connection.down));

		for (const [index, request] of requests.entries()) {
			if (request.wireStart >= connection.upMark) {
				window.parsedUpBytes += request.wireBytes;

				if (request.head.startsWith("POST /sync")) {
					this.readPush(request, responses[index], connection.downMark, window);
				}
			}
		}

		for (const segment of responses) {
			if (segment.headers === null) throw new Error("A response continues from before the capture started");

			const isStream = segment.headers.get("content-type")?.includes("text/event-stream") ?? false;

			if (isStream) {
				this.readStream(segment, connection.downMark, window);
			} else if (segment.wireStart >= connection.downMark) {
				window.parsedDownBytes += segment.wireBytes;
			}
		}
	}

	/** Adds a push request and the wire bytes of its response after `mark` to `window`. */
	private readPush(
		request: HttpMessage,
		response: ResponseSegment | undefined,
		mark: number,
		window: PayloadWindow,
	): void {
		const encoding = request.headers.get("content-encoding") ?? null;

		window.pushBodies.push(decodeBody(request.body, encoding));
		window.pushWireBodyBytes.push(request.body.length);
		window.pushEncodings.push(encoding);
		window.pushRequestWireBytes += request.wireBytes;

		if (response && response.wireStart >= mark) window.pushResponseWireBytes += response.wireBytes;
	}

	/** Adds an event stream's frames, heartbeats and wire bytes after `mark` to `window`. */
	private readStream(segment: ResponseSegment, mark: number, window: PayloadWindow): void {
		const encoding = segment.headers?.get("content-encoding") ?? null;
		const firstChunk = segment.chunks.findIndex((chunk) => chunk.wireStart >= mark);

		if (segment.wireStart >= mark) {
			window.parsedDownBytes += segment.wireBytes - segment.chunks.reduce((total, chunk) => total + chunk.wireBytes, 0);
		}

		if (firstChunk >= 0) this.readFrames(decodeStream(segment, encoding, firstChunk), encoding, window);
	}

	/** Adds the frames, heartbeats and wire bytes of the decoded chunks in the window to `window`. */
	private readFrames(decoded: DecodedStream, encoding: string | null, window: PayloadWindow): void {
		const windowStart = decoded.chunks[0]?.start ?? decoded.body.length;
		const frames = parseFrames(decoded.body).filter((frame) => frame.start >= windowStart);
		const carried = new Set<Chunk>();

		for (const chunk of decoded.chunks) window.parsedDownBytes += chunk.wireBytes;

		window.snapshotFrames += frames.filter((frame) => frame.event === "snapshot").length;

		for (const frame of frames.filter((candidate) => candidate.event === "entries")) {
			window.entriesFrames.push(frame.data);
			window.frameEncodings.push(encoding);

			for (const chunk of decoded.chunks) {
				if (chunk.start < frame.end && frame.start < chunk.end) carried.add(chunk);
			}
		}

		for (const chunk of carried) window.entriesWireBytes += chunk.wireBytes;

		for (const chunk of decoded.chunks.filter((candidate) => !carried.has(candidate))) {
			if (decoded.body.toString("utf8", chunk.start, chunk.end) === heartbeat) {
				window.heartbeatWireBytes += chunk.wireBytes;
			}
		}
	}
}
