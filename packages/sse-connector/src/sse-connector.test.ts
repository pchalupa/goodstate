import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { array, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { SyncEngine } from "@goodstate/sync-engine";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SsePushError } from "./errors/sse-push-error";
import { SseConnector } from "./sse-connector";

const schema = new Schema({ tickets: array(object({ title: string() })), language: string() });

let sources: FakeEventSource[] = [];

class FakeEventSource extends EventTarget {
	public static readonly CLOSED = 2;
	public readyState = 1;
	public onopen: (() => void) | null = null;
	public onerror: (() => void) | null = null;
	public closed = false;
	public readonly url: string;

	constructor(url: string | URL) {
		super();
		this.url = String(url);
		sources.push(this);
	}

	public close(): void {
		this.closed = true;
		this.readyState = FakeEventSource.CLOSED;
	}

	public emit(data: string): void {
		this.dispatchEvent(new MessageEvent("entries", { data }));
	}

	public reconnect(): void {
		this.onopen?.();
	}

	public shutDown(): void {
		this.readyState = FakeEventSource.CLOSED;
		this.onerror?.();
	}
}

const fetchMock = vi.fn<typeof fetch>();

/** Pushes with their `Content-Encoding` and their body, gunzipped when it is gzip. */
const pushes = () =>
	Promise.all(
		fetchMock.mock.calls.map(
			async ([url, init]): Promise<{ url: string; method?: string; encoding: string | null; body: unknown }> => {
				const encoding = new Headers(init?.headers).get("Content-Encoding");
				const body = init?.body;
				let text = "";

				if (typeof body === "string") text = body;
				else if (body instanceof ArrayBuffer || ArrayBuffer.isView(body)) {
					let stream = new Blob([body]).stream();

					if (encoding === "gzip") stream = stream.pipeThrough(new DecompressionStream("gzip"));

					text = await new Response(stream).text();
				}

				return { url: String(url), method: init?.method, encoding, body: JSON.parse(text) };
			},
		),
	);

const language = (value: string) => JSON.stringify({ language: new LWWRegister(value, "language").encode() });

const engines: SyncEngine[] = [];

const connect = async ({ url = "http://remote.test", snapshot = "{}" } = {}) => {
	const store = new Store(schema);
	const sync = new SyncEngine(store, new SseConnector(new URL(url)));
	const syncEngineDidFail = vi.fn();

	sync.onError(syncEngineDidFail);
	engines.push(sync);
	sync.connect();
	sources.at(-1)?.emit(snapshot);

	await vi.waitFor(() => {
		expect(sync.connecting).toBe(false);
	});

	return { store, sync, syncEngineDidFail };
};

describe("SseConnector", () => {
	beforeEach(() => {
		sources = [];
		fetchMock.mockReset().mockImplementation(async () => new Response());
		vi.stubGlobal("fetch", fetchMock);
		vi.stubGlobal("EventSource", FakeEventSource);
	});

	afterEach(() => {
		for (const engine of engines.splice(0)) engine.dispose();

		vi.unstubAllGlobals();
	});

	it("opens the stream and pushes existing edits only after connect", async () => {
		const store = new Store(schema);
		const sync = new SyncEngine(store, new SseConnector(new URL("http://remote.test/sync")));

		engines.push(sync);
		store.mutate((draft) => {
			draft.language = "cs";
		});
		await Promise.resolve();

		expect(sync.idle).toBe(true);
		expect(sources).toHaveLength(0);
		expect(await pushes()).toStrictEqual([]);

		sync.connect();

		expect(sources).toHaveLength(1);
		sources[0]?.emit("{}");

		await vi.waitFor(async () => {
			expect(await pushes()).toContainEqual({
				url: "http://remote.test/sync",
				method: "POST",
				encoding: "gzip",
				body: expect.objectContaining({ language: expect.objectContaining({ data: "cs" }) }),
			});
		});
	});

	it("streams and pushes at the same URL", async () => {
		await connect({ url: "http://remote.test/sync" });

		expect(sources[0]?.url).toBe("http://remote.test/sync");
		await vi.waitFor(async () => {
			expect((await pushes())[0]?.url).toBe("http://remote.test/sync");
		});
	});

	it("bootstraps the store from the first event", async () => {
		const { store } = await connect({ snapshot: language("cs") });

		expect(store.query((state) => state).language).toBe("cs");
	});

	it("posts the fields one change touched as one batch", async () => {
		const { store } = await connect();

		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(async () => {
			expect(await pushes()).toContainEqual({
				url: "http://remote.test/",
				method: "POST",
				encoding: "gzip",
				body: { language: expect.objectContaining({ data: "cs" }) },
			});
		});
	});

	it("gzips pushes by default", async () => {
		const { store } = await connect();

		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});

		const decoded = await pushes();

		expect(decoded.map(({ encoding }) => encoding)).toStrictEqual(["gzip", "gzip"]);
		expect(decoded.map(({ body }) => body)).toContainEqual({ language: expect.objectContaining({ data: "cs" }) });
	});

	it("pushes plain JSON when CompressionStream is missing", async () => {
		vi.stubGlobal("CompressionStream", undefined);

		const { store } = await connect();

		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});
		expect((await pushes()).map(({ encoding }) => encoding)).toStrictEqual([null, null]);
	});

	it("aborts a compressed push when the engine reconnects while it is compressing", async () => {
		let release = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});

		vi.stubGlobal(
			"CompressionStream",
			class extends TransformStream<Uint8Array, Uint8Array> {
				constructor() {
					super({
						async transform(chunk, controller) {
							await gate;
							controller.enqueue(chunk);
						},
					});
				}
			},
		);

		const { sync } = await connect();

		sync.reconnect();
		sources.at(-1)?.emit("{}");
		release();

		await vi.waitFor(() => {
			expect(fetchMock).toHaveBeenCalled();
		});
		expect(fetchMock.mock.calls.some(([, init]) => init?.signal?.aborted === true)).toBe(true);
	});

	it.each([400, 415, 500])(
		"reports a gzip push the server answers with %i as SsePushError, without a plain resend",
		async (status) => {
			fetchMock.mockImplementation(async () => new Response(null, { status }));

			const { syncEngineDidFail } = await connect();

			await vi.waitFor(() => {
				expect(syncEngineDidFail).toHaveBeenCalledWith(expect.objectContaining({ name: "SsePushError", status }));
			});
			expect((await pushes()).map(({ encoding }) => encoding)).toStrictEqual(["gzip"]);
		},
	);

	it("aborts a push in flight when the engine reconnects, so the new connection can push", async () => {
		fetchMock.mockImplementationOnce(
			(_url, init) =>
				new Promise((_resolve, reject) => {
					init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
				}),
		);

		const { sync, syncEngineDidFail } = await connect();

		sync.reconnect();
		sources.at(-1)?.emit("{}");

		await vi.waitFor(() => {
			expect(fetchMock).toHaveBeenCalledTimes(2);
		});
		expect(fetchMock.mock.calls[0]?.[1]?.signal?.aborted).toBe(true);
		expect(syncEngineDidFail).not.toHaveBeenCalled();
	});

	it("reports a failed push to error listeners", async () => {
		fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));

		const { syncEngineDidFail } = await connect();

		await vi.waitFor(() => {
			expect(syncEngineDidFail).toHaveBeenCalledWith(expect.objectContaining({ name: "SsePushError", status: 500 }));
		});
		expect(syncEngineDidFail.mock.calls[0]?.[0]).toBeInstanceOf(SsePushError);
	});

	it("reports each failed push once", async () => {
		fetchMock.mockImplementation(async () => new Response(null, { status: 500 }));

		const { store, syncEngineDidFail } = await connect();

		await vi.waitFor(() => {
			expect(syncEngineDidFail).toHaveBeenCalledOnce();
		});
		store.mutate((draft) => {
			draft.language = "cs";
		});

		await vi.waitFor(() => {
			expect(syncEngineDidFail).toHaveBeenCalledTimes(2);
		});
		await new Promise((resolve) => setTimeout(resolve, 20));

		expect(syncEngineDidFail).toHaveBeenCalledTimes(2);
	});

	it("reports an event it cannot parse or decode and keeps listening", async () => {
		const { store, syncEngineDidFail } = await connect();

		sources[0]?.emit("update");
		sources[0]?.emit("[]");
		sources[0]?.emit(JSON.stringify({ language: "garbage" }));
		sources[0]?.emit(language("cs"));

		expect(syncEngineDidFail).toHaveBeenCalledTimes(3);
		expect(store.query((state) => state).language).toBe("cs");
	});

	it.each([
		["is not JSON", "update"],
		["is not an object", "[]"],
	])("disconnects and reports the failure when the first event %s", async (_reason, snapshot) => {
		const { sync, syncEngineDidFail } = await connect({ snapshot });

		expect(sync.disconnected).toBe(true);
		expect(syncEngineDidFail).toHaveBeenCalledExactlyOnceWith(expect.any(Error));
		expect(sources[0]?.closed).toBe(true);
	});

	it("pushes the full state again after the browser reconnects", async () => {
		const { store } = await connect();

		store.mutate((draft) => {
			draft.language = "cs";
		});
		await vi.waitFor(async () => {
			expect(await pushes()).toHaveLength(2);
		});
		sources[0]?.reconnect();

		await vi.waitFor(async () => {
			expect((await pushes())[2]?.body).toStrictEqual(JSON.parse(JSON.stringify(store.encode().data)));
		});
	});

	it("waits disconnected after the browser closes the stream for good", async () => {
		const { sync } = await connect();

		sources[0]?.shutDown();

		expect(sync.disconnected).toBe(true);
		expect(sources).toHaveLength(1);
		expect(sources[0]?.closed).toBe(true);
	});

	it("reopens the stream when the app retries", async () => {
		const { store, sync } = await connect();

		sources[0]?.shutDown();
		sync.retry();

		expect(sources).toHaveLength(2);

		sources[1]?.emit(language("cs"));

		await vi.waitFor(() => {
			expect(sync.connected).toBe(true);
		});
		expect(store.query((state) => state).language).toBe("cs");
	});

	it("retries again after a failed retry", async () => {
		const { sync, syncEngineDidFail } = await connect();

		sources[0]?.shutDown();
		sync.retry();
		sources[1]?.shutDown();

		await vi.waitFor(() => {
			expect(sync.disconnected).toBe(true);
		});
		expect(syncEngineDidFail).toHaveBeenCalledWith(expect.any(Error));

		sync.retry();

		expect(sources).toHaveLength(3);
	});
});
