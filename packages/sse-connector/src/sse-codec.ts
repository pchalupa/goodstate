import { assertString } from "@goodstate/guards/assert-string";
import { isBoolean } from "@goodstate/guards/is-boolean";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import type { Entries } from "@goodstate/sync-engine/connector";

import { SseMessageMalformedError } from "./errors/sse-message-malformed-error";

/**
 * Event name on the stream.
 *
 * - `snapshot` carries all roots on connect and reconnect.
 * - `entries` carries changed roots or a push.
 * - `failure` reports a server error. `EventSource` reserves `error` for connection problems.
 *
 * @example
 * import type { SseMessageKind } from "@goodstate/sse-connector/sse-codec";
 *
 * const kinds: SseMessageKind[] = ["snapshot", "entries", "failure"];
 * for (const kind of kinds) eventSource.addEventListener(kind, () => console.log(kind));
 */
export type SseMessageKind = "snapshot" | "entries" | "failure";

/**
 * Server error sent on the stream or in a push response.
 *
 * @example
 * import type { SseFailure } from "@goodstate/sse-connector/sse-codec";
 *
 * const revoked: SseFailure = { code: "revoked", message: "Access revoked.", fatal: true };
 *
 * await stream.writeSSE(codec.encode({ kind: "failure", failure: revoked }));
 */
export interface SseFailure {
	/** Machine-readable reason such as `revoked`. */
	code: string;
	/** Human-readable explanation. */
	message: string;
	/** If true, close the stream or stop retrying the rejected push. */
	fatal: boolean;
}

/**
 * Full snapshot or batch of changed roots.
 *
 * @example
 * import type { SseEntriesMessage } from "@goodstate/sse-connector/sse-codec";
 *
 * const snapshot: SseEntriesMessage = { kind: "snapshot", entries: store.encode().data };
 *
 * await stream.writeSSE(codec.encode(snapshot));
 */
export interface SseEntriesMessage {
	/** Pushes always use `entries`. Only the stream sends `snapshot`. */
	kind: "snapshot" | "entries";
	/** Encoded entries keyed by root name. */
	entries: Entries;
}

/**
 * Failure event or rejected push response.
 *
 * @example
 * import type { SseFailureMessage } from "@goodstate/sse-connector/sse-codec";
 *
 * const answer: SseFailureMessage = {
 * 	kind: "failure",
 * 	failure: { code: "malformed-push", message: "The push isn't valid entries.", fatal: true },
 * };
 *
 * new Response(codec.encode(answer).data, { status: 400, headers: { "Content-Type": "application/json" } });
 */
export interface SseFailureMessage {
	/** Stream event name. */
	kind: "failure";
	/** Error details and retry guidance. */
	failure: SseFailure;
}

/**
 * Message exchanged with a sync server.
 *
 * @example
 * import type { SseMessage } from "@goodstate/sse-connector/sse-codec";
 *
 * const send = (message: SseMessage) => stream.writeSSE(codec.encode(message));
 */
export type SseMessage = SseEntriesMessage | SseFailureMessage;

/**
 * Converts sync messages to and from SSE events.
 *
 * Use the `data` of an `entries` event as the push body and the `data` of a `failure` event as its error response.
 *
 * @example
 * import { SseCodec } from "@goodstate/sse-connector/sse-codec";
 *
 * const codec = new SseCodec();
 *
 * await stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));
 */
export class SseCodec {
	/** The `client` query parameter identifies the connector on both streams and pushes. */
	public static readonly queryParams = { client: "client" } as const;

	/** Returns the event name and JSON payload. */
	public encode(message: SseMessage): { event: SseMessageKind; data: string } {
		switch (message.kind) {
			case "snapshot":
			case "entries":
				return { event: message.kind, data: JSON.stringify(message.entries) };
			case "failure":
				return { event: message.kind, data: JSON.stringify(message.failure) };
		}
	}

	/**
	 * Parses JSON text from a stream event or push body.
	 *
	 * @throws {SseMessageMalformedError} For an unknown kind or an invalid payload.
	 *
	 * @example
	 * const { entries } = codec.decode("entries", await request.text());
	 */
	public decode(kind: "snapshot" | "entries", data: unknown): SseEntriesMessage;
	public decode(kind: "failure", data: unknown): SseFailureMessage;
	public decode(kind: string, data: unknown): SseMessage;
	public decode(kind: string, data: unknown): SseMessage {
		const subject = `The ${kind} message`;

		try {
			assertString(data);

			const value: unknown = JSON.parse(data);

			if ((kind === "snapshot" || kind === "entries") && isPlainObject(value)) return { kind, entries: value };
			else if (
				kind === "failure" &&
				isPlainObject(value) &&
				isString(value.code) &&
				isString(value.message) &&
				isBoolean(value.fatal)
			) {
				return { kind, failure: { code: value.code, message: value.message, fatal: value.fatal } };
			}
		} catch (error) {
			throw new SseMessageMalformedError(subject, { cause: error });
		}

		throw new SseMessageMalformedError(subject);
	}
}
