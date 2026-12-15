import { describe, expect, it } from "vitest";

import { string } from ".";
import { ObjectShape } from "./object-shape";

describe("ObjectShape", () => {
	it("exposes its properties", () => {
		const name = string();
		const objectSchema = new ObjectShape({ name });

		expect(objectSchema.properties.name).toBe(name);
	});
});
