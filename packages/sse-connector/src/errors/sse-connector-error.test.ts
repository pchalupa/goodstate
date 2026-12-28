import { describe, expect, it } from "vitest";

import { SseConnectorError } from "./sse-connector-error";
import { SseSubscribeError } from "./sse-subscribe-error";

describe("SseConnectorError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(SseConnectorError.is(new SseConnectorError("failed"))).toBe(true);
		expect(SseConnectorError.is(new SseSubscribeError(new URL("https://example.com/sync")))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(SseSubscribeError.is(new SseConnectorError("failed"))).toBe(false);
		expect(SseConnectorError.is(new Error("failed"))).toBe(false);
	});
});
