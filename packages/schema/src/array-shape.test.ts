import { describe, expect, it } from "vitest";

import { string } from ".";
import { ArrayShape } from "./array-shape";

describe("ArrayShape", () => {
	it("exposes its items", () => {
		const items = string();
		const arraySchema = new ArrayShape(items);

		expect(arraySchema.items).toBe(items);
	});
});
