import { assertString } from "@goodstate/guards/assert-string";
import { isBoolean } from "@goodstate/guards/is-boolean";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import type { Entries } from "@goodstate/sync-engine/connector";

import { SseMessageMalformedError } from "./errors/sse-message-malformed-error";

/**
 * Kind of a message, which is also its event name on the stream:
 *
 * - `snapshot`: entries of every root, sent first and again after every reconnect.
 * - `entries`: entries of the roots a change touched, on the stream or as a push.
 * - `failure`: an `SseFailure`, on the stream or as a push's error answer. Not named `error`, which `EventSource` uses for
 *   its own connection errors.
 */
export type SseMessageKind = "snapshot" | "entries" | "failure";

/**
 * A failure the server reports. On the stream a fatal one ends the connection; as a push's error answer a fatal one
 * means sending the same push again won't help.
 */
export interface SseFailure {
	code: string;
	message: string;
	fatal: boolean;
}

/** Entries sent down as a `snapshot` or `entries` event, or up as a push. */
export interface SseEntriesMessage {
	kind: "snapshot" | "entries";
	entries: Entries;
}

/** A failure sent as a `failure` event, or as a push's error answer. */
export interface SseFailureMessage {
	kind: "failure";
	failure: SseFailure;
}

/** A message on the stream or in a push request. */
export type SseMessage = SseEntriesMessage | SseFailureMessage;

/**
 * Converts messages to and from their wire form. A push's body is the `data` of an `entries` message, and its error
 * answer is the `data` of a `failure` message.
 *
 * @example
 * await stream.writeSSE(codec.encode({ kind: "snapshot", entries: store.encode().data }));
 */
export class SseCodec {
	/** Names of the query parameters the stream and pushes carry. `client` is a connector's random id. */
	public static readonly queryParams = { client: "client" } as const;

	public encode(message: SseMessage): { event: SseMessageKind; data: string } {
		switch (message.kind) {
			case "snapshot":
			case "entries":
				return { event: message.kind, data: JSON.stringify(message.entries) };
			case "failure":
				return { event: message.kind, data: JSON.stringify(message.failure) };
		}
	}

	/** @throws {SseMessageMalformedError} When the kind is unknown or the data doesn't match it. */
	public decode(kind: "snapshot" | "entries", data: unknown): SseEntriesMessage;
	public decode(kind: "failure", data: unknown): SseFailureMessage;
	public decode(kind: string, data: unknown): SseMessage;
	public decode(kind: string, data: unknown): SseMessage {
		const subject = `The ${kind} message`;

		try {
			assertString(data);

			const value = JSON.parse(data);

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
