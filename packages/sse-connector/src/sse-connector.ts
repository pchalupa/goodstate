import type { Connector, ConnectorDelegate, Entries } from "@goodstate/sync-engine/connector";

import { SsePushError } from "./errors/sse-push-error";
import { SseStreamError } from "./errors/sse-stream-error";
import { SseSubscribeError } from "./errors/sse-subscribe-error";
import { EventStream } from "./event-stream";
import { SseCodec, type SseFailure, type SseMessageKind } from "./sse-codec";

/**
 * Receives server-sent events and posts one batch per request to the same URL.
 *
 * @example
 * import { SseConnector } from "@goodstate/sse-connector";
 * import { SyncEngine } from "@goodstate/sync-engine";
 *
 * const remote = new SyncEngine(store, new SseConnector(new URL("https://example.com/sync")));
 *
 * remote.onError((error) => console.error(error));
 * remote.connect();
 */
export class SseConnector implements Connector {
	/** Set by the `SyncEngine` that owns this connector. */
	public delegate?: ConnectorDelegate;

	readonly #url: URL;
	readonly #sessionUrl: URL;
	readonly #codec = new SseCodec();
	#stream?: EventStream<SseMessageKind>;
	#signal?: AbortSignal;

	/**
	 * Reuses one random `client` ID across reconnects.
	 *
	 * @param url Streams on `GET` and accepts pushes on `POST`. Other query parameters are preserved.
	 */
	constructor(url: URL) {
		this.#url = url;
		this.#sessionUrl = new URL(url);

		this.#sessionUrl.searchParams.set(SseCodec.queryParams.client, crypto.randomUUID());
	}

	/** Resolves after the first `snapshot`. Aborting `signal` also cancels pending pushes. */
	public async open(signal: AbortSignal): Promise<void> {
		const stream = new EventStream(this.#sessionUrl, ["snapshot", "entries", "failure"]);

		this.#signal = signal;
		this.#stream = stream;

		await new Promise<void>((resolve, reject) => {
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });

			stream.delegate = {
				eventStreamDidReceive: (event, data) => {
					try {
						const message = this.#codec.decode(event, data);

						if (message.kind === "failure") {
							const failure = this.#streamErrorOf(message.failure);

							if (failure.fatal) {
								stream.close();
								reject(failure);
							} else {
								this.delegate?.connectorDidFail(failure);
							}

							return;
						}

						this.delegate?.connectorDidReceive(message.entries);

						if (message.kind === "snapshot") {
							stream.delegate = {
								eventStreamDidReceive: (nextEvent, nextData) => {
									try {
										const next = this.#codec.decode(nextEvent, nextData);

										if (next.kind === "failure") {
											const nextFailure = this.#streamErrorOf(next.failure);

											if (nextFailure.fatal) stream.close();

											this.delegate?.connectorDidFail(nextFailure);

											if (nextFailure.fatal) this.delegate?.connectorDidClose();

											return;
										}

										this.delegate?.connectorDidReceive(next.entries);

										if (next.kind === "snapshot") this.delegate?.connectorDidReconnect();
									} catch (error) {
										this.delegate?.connectorDidFail(error);
									}
								},
								eventStreamDidClose: () => this.delegate?.connectorDidClose(),
							};
							resolve();
						}
					} catch (error) {
						if (event === "snapshot") reject(error);
						else this.delegate?.connectorDidFail(error);
					}
				},
				eventStreamDidClose: () => reject(new SseSubscribeError(this.#url)),
			};
			stream.open();
		});
	}

	/** Closes the event stream. The `open` signal controls pending pushes. */
	public close(): void {
		this.#stream?.close();
	}

	/**
	 * Posts JSON with gzip compression when `CompressionStream` is available.
	 *
	 * @throws {SsePushError} For HTTP statuses outside `2xx`.
	 * @throws {TypeError} For network failures.
	 */
	public async send(entries: Entries): Promise<void> {
		const signal = this.#signal;
		const json = this.#codec.encode({ kind: "entries", entries }).data;
		const headers = new Headers({ "Content-Type": "application/json", Accept: "application/json" });
		let body: ArrayBuffer | string = json;

		if (typeof CompressionStream === "function") {
			body = await new Response(new Blob([json]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
			headers.append("Content-Encoding", "gzip");
		}

		const response = await fetch(this.#sessionUrl, { method: "POST", headers, body, signal });

		if (!response.ok) {
			let code: string | undefined;

			try {
				code = this.#codec.decode("failure", await response.text()).failure.code;
			} catch {
				code = undefined;
			}

			throw new SsePushError(this.#url, response.status, code);
		}
	}

	#streamErrorOf({ code, message, fatal }: SseFailure): SseStreamError {
		return new SseStreamError(this.#url, code, message, fatal);
	}
}
