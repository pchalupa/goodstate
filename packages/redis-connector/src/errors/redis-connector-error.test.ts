import { describe, expect, it } from "vitest";

import { RedisConnectorError } from "./redis-connector-error";
import { RedisMessageError } from "./redis-message-error";

describe("RedisConnectorError.is", () => {
	it("accepts instances of the class it's called on and its subclasses", () => {
		expect(RedisConnectorError.is(new RedisConnectorError("failed"))).toBe(true);
		expect(RedisConnectorError.is(new RedisMessageError("goodstate"))).toBe(true);
	});

	it("rejects superclass instances and other values", () => {
		expect(RedisMessageError.is(new RedisConnectorError("failed"))).toBe(false);
		expect(RedisConnectorError.is(new Error("failed"))).toBe(false);
	});
});
