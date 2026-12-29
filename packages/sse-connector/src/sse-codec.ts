import { assertString } from "@goodstate/guards/assert-string";
import { isBoolean } from "@goodstate/guards/is-boolean";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import type { Entries } from "@goodstate/sync-engine/connector";

import { SseMessageMalformedError } from "./errors/sse-message-malformed-error";

/**
 * Kind of a message, which is also its event name on the stream.
 *
 * - `snapshot`: entries of every root, sent first and again after every reconnect.
 * - `entries`: entries of the roots a change touched, on the stream or as a push.
 * - `failure`: an {@link SseFailure}, on the stream or as a push's error answer. Not named `error`, which `EventSource`
 *   uses for its own connection errors.
 *
 * @example
 * import type { SseMessageKind } from "@goodstate/sse-connector/sse-codec";
 *
 * const kinds: SseMessageKind[] = ["snapshot", "entries", "failure"];
 *
 * for (const kind of kinds) eventSource.addEventListener(kind, (event) => console.log(kind, event.data));
 */
export type SseMessageKind = "snapshot" | "entries" | "failure";

/**
 * Failure the server reports on the stream or as a push's error answer.
 *
 * @example
 * import type { SseFailure } from "@goodstate/sse-connector/sse-codec";
 *
 * const revoked: SseFailure = { code: "revoked", message: "Access revoked.", fatal: true };
 *
 * await stream.writeSSE(codec.encode({ kind: "failure", failure: revoked }));
 */
export interface SseFailure {
	/** Machine-readable reason, such as `revoked`, that clients can branch on. */
	code: string;
	/** Human-readable explanation. */
	message: string;
	/** Whether the failure ends the stream, or, for a push's answer, whether sending the push again won't help. */
	fatal: boolean;
}

/**
 * Entries sent down as a `snapshot` or `entries` event, or up as a push.
 *
 * @example
 * import type { SseEntriesMessage } from "@goodstate/sse-connector/sse-codec";
 *
 * const snapshot: SseEntriesMessage = { kind: "snapshot", entries: store.encode().data };
 *
 * await stream.writeSSE(codec.encode(snapshot));
 */
export interface SseEntriesMessage {
	/** `snapshot` for every root's entry, or `entries` for the roots one change touched and for a push. */
	kind: "snapshot" | "entries";
	/** Encoded entries keyed by root name, for the receiver to merge. */
	entries: Entries;
}

/**
 * A failure sent as a `failure` event, or as a push's error answer.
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
	/** Event name of every failure. */
	kind: "failure";
	/** What failed and whether trying again helps. */
	failure: SseFailure;
}

/**
 * A message on the stream or in a push request.
 *
 * @example
 * import type { SseMessage } from "@goodstate/sse-connector/sse-codec";
 *
 * const send = (message: SseMessage) => stream.writeSSE(codec.encode(message));
 */
export type SseMessage = SseEntriesMessage | SseFailureMessage;

/**
 * Codec for the messages a sync server and `SseConnector` exchange on the stream and in pushes.
 *
 * A push's body is the `data` of an `entries` message, and its error answer is the `data` of a `failure` message.
 *
 * @example
 * import { SseCodec } from "@goodstate/sse-connector/sse-codec";
 *
 * const codec = new SseCodec();
 *
 * await stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));
 */
export class SseCodec {
	/** Names of the query parameters on stream and push URLs, where `client` carries a connector's random id. */
	public static readonly queryParams = { client: "client" } as const;

	/** Converts a message to its event name and JSON `data`, ready for an SSE stream or a push body. */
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
	 * Parses a stream event's `data` or a push body as a message of the given kind.
	 *
	 * @param data JSON text, as an event's `data` or a push's body carries it.
	 * @throws {SseMessageMalformedError} When the kind is unknown or the data doesn't match it.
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
