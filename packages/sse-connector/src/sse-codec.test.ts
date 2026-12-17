import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";
import { describe, expect, it } from "vitest";

import { SseMessageMalformedError } from "./errors/sse-message-malformed-error";
import { SseCodec, type SseMessage } from "./sse-codec";

const codec = new SseCodec();
const entries = { language: { key: "language", data: "cs", metadata: { kind: "LWWRegister" } } };

describe("SseCodec", () => {
	it.each<SseMessage>([
		{ kind: "snapshot", entries },
		{ kind: "entries", entries },
		{ kind: "failure", failure: { code: "revoked", message: "Access revoked.", fatal: true } },
	])("decodes the $kind message it encodes", (message) => {
		const { event, data } = codec.encode(message);

		expect(event).toBe(message.kind);
		expect(codec.decode(event, data)).toStrictEqual(message);
	});

	it.each([
		["an unknown kind", "error", JSON.stringify(entries)],
		["data that isn't a string", "snapshot", 1],
		["data that isn't JSON", "entries", "nope"],
		["entries that aren't an object", "snapshot", "[]"],
		["a failure without fatal", "failure", JSON.stringify({ code: "x", message: "y" })],
		["a failure with a code that isn't a string", "failure", JSON.stringify({ code: 1, message: "y", fatal: true })],
	])("rejects %s", (_reason, event, data) => {
		expect(() => codec.decode(event, data)).toThrow(SseMessageMalformedError);
	});

	it.each([
		["data that isn't a string", 1, AssertionFailedError],
		["data that isn't JSON", "nope", SyntaxError],
	])("keeps why it rejects %s as the cause", (_reason, data, cause) => {
		expect(() => codec.decode("entries", data)).toThrow(
			expect.objectContaining({ name: "SseMessageMalformedError", cause: expect.any(cause) }),
		);
	});
});
