import { constants, createGzip } from "node:zlib";

import { describe, expect, it } from "vitest";

import {
	decodeBody,
	decodeChunked,
	decodeStream,
	parseFrames,
	parseRequests,
	parseResponses,
} from "./payload-capture.ts";

const chunk = (text: string) => `${Buffer.byteLength(text).toString(16)}\r\n${text}\r\n`;

/** Gzips each text with one shared compressor and a sync flush after each, as the sync server does for every event. */
async function gzipFlushed(texts: string[]): Promise<Buffer[]> {
	const gzip = createGzip({ flush: constants.Z_SYNC_FLUSH });
	const outputs: Buffer[] = [];

	for (const text of texts) {
		const output = await new Promise<Buffer>((resolve, reject) => {
			const parts: Buffer[] = [];
			const collect = (data: Buffer) => parts.push(data);

			gzip.on("data", collect);
			gzip.write(text, (error) => {
				if (error) reject(error);
			});
			gzip.flush(constants.Z_SYNC_FLUSH, () => {
				setImmediate(() => {
					gzip.off("data", collect);
					resolve(Buffer.concat(parts));
				});
			});
		});

		outputs.push(output);
	}

	gzip.close();

	return outputs;
}

describe("decodeChunked", () => {
	it("joins chunks and ignores a partial trailing chunk", () => {
		const wire = Buffer.from(`${chunk("hello ")}${chunk("world")}a\r\nabc`);

		expect(decodeChunked(wire).body.toString()).toBe("hello world");
	});
});

describe("parseResponses", () => {
	it("decodes a preflight, then a chunked event stream whose frames split across chunks", () => {
		const frame = 'event: entries\ndata: {"a":1}\n\n';
		const wire = Buffer.from(
			`HTTP/1.1 204 No Content\r\nConnection: keep-alive\r\n\r\nHTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nContent-Type: text/event-stream\r\n\r\n${chunk(frame.slice(0, 10))}${chunk(frame.slice(10))}${chunk(": ping\n\n")}`,
		);
		const segments = parseResponses(wire);

		expect(segments).toHaveLength(2);
		expect(segments[1]?.headers?.get("content-encoding")).toBeUndefined();
		expect(
			parseFrames(segments[1]?.body ?? Buffer.alloc(0))
				.filter((candidate) => candidate.event === "entries")
				.map((entry) => String(entry.data)),
		).toStrictEqual(['{"a":1}']);
	});

	it("keeps a response that follows a finished continuation on the same socket", () => {
		const wire = Buffer.from(`${chunk("tail")}0\r\n\r\nHTTP/1.1 204 No Content\r\n\r\n`);
		const segments = parseResponses(wire);

		expect(segments.map((segment) => segment.status)).toStrictEqual([null, 204]);
		expect(segments.reduce((total, segment) => total + segment.wireBytes, 0)).toBe(wire.length);
	});

	it("accounts every wire byte to a chunk, a head or a terminator", () => {
		const frame = 'event: entries\ndata: {"c":3}\n\n';
		const wire = Buffer.from(`${chunk(": ping\n\n")}${chunk(frame)}`);
		const [segment] = parseResponses(wire);
		const parsed = parseFrames(segment?.body ?? Buffer.alloc(0)).find((candidate) => candidate.event === "entries");
		const carrying = segment?.chunks.filter(
			(entry) => entry.start < (parsed?.end ?? 0) && (parsed?.start ?? 0) < entry.end,
		);

		expect(segment?.wireBytes).toBe(wire.length);
		expect(carrying?.map((entry) => entry.wireBytes)).toStrictEqual([Buffer.byteLength(chunk(frame))]);
	});

	it("treats bytes without a head as the continuation of a chunked body", () => {
		const frame = 'event: entries\ndata: {"b":2}\n\n';
		const [segment] = parseResponses(Buffer.from(chunk(frame)));

		expect(segment?.headers).toBeNull();
		expect(
			parseFrames(segment?.body ?? Buffer.alloc(0))
				.filter((candidate) => candidate.event === "entries")
				.map((entry) => String(entry.data)),
		).toStrictEqual(['{"b":2}']);
	});
});

describe("parseRequests", () => {
	it("reads bodies by content length across pipelined requests", () => {
		const wire = Buffer.from(
			"POST /sync HTTP/1.1\r\nContent-Length: 3\r\n\r\nabcPOST /sync HTTP/1.1\r\ncontent-length: 2\r\n\r\nde",
		);
		const requests = parseRequests(wire);

		expect(requests.map((request) => request.body.toString())).toStrictEqual(["abc", "de"]);
		expect(requests.reduce((total, request) => total + request.wireBytes, 0)).toBe(wire.length);
	});
});

describe("parseFrames", () => {
	it("names each event and skips comments", () => {
		const body = Buffer.from('event: snapshot\ndata: {"a":1}\n\n: ping\n\nevent: entries\ndata: {"b":2}\n\n');

		expect(parseFrames(body).map((frame) => [frame.event, String(frame.data)])).toStrictEqual([
			["snapshot", '{"a":1}'],
			["entries", '{"b":2}'],
		]);
	});
});

describe("decodeStream", () => {
	it("decodes a gzip event stream with one compressor and maps each flushed chunk to its event", async () => {
		const events = ['event: snapshot\ndata: {"a":1}\n\n', ": ping\n\n", 'event: entries\ndata: {"a":2}\n\n'];
		const compressed = await gzipFlushed(events);
		const wire = Buffer.concat([
			Buffer.from(
				"HTTP/1.1 200 OK\r\nTransfer-Encoding: chunked\r\nContent-Type: text/event-stream\r\nContent-Encoding: gzip\r\n\r\n",
			),
			...compressed.map((data) =>
				Buffer.concat([Buffer.from(`${data.length.toString(16)}\r\n`), data, Buffer.from("\r\n")]),
			),
		]);
		const [segment] = parseResponses(wire);

		if (segment === undefined) throw new Error("No segment");

		const decoded = decodeStream(segment, "gzip", 1);

		expect(String(decoded.body)).toBe(events.join(""));
		expect(decoded.chunks.map((entry) => decoded.body.toString("utf8", entry.start, entry.end))).toStrictEqual(
			events.slice(1),
		);
		expect(decoded.chunks.map((entry) => entry.wireBytes)).toStrictEqual(
			compressed.slice(1).map((data) => `${data.length.toString(16)}\r\n`.length + data.length + 2),
		);
	});
});

describe("decodeBody", () => {
	it("passes plain bodies through and rejects unknown encodings", () => {
		expect(String(decodeBody(Buffer.from("x"), null))).toBe("x");
		expect(() => decodeBody(Buffer.from("x"), "br")).toThrow("Unsupported content encoding br");
	});
});
