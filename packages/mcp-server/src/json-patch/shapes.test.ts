import { array, boolean, enumeration, number, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { describe, expect, it } from "vitest";

import { defaultOf, describeShape } from "./shapes";

describe("defaultOf", () => {
	it("gives every shape the default the store gives it", () => {
		const schema = new Schema({
			text: string(),
			count: number(),
			flag: boolean(),
			mode: enumeration("light", "dark"),
			nested: object({ text: string(), flag: boolean(), counts: array(number()) }),
			rows: array(object({ id: string() })),
		});
		const state = new Store(schema).query((snapshot) => snapshot);
		const defaults = Object.fromEntries(
			Object.entries(schema.properties).map(([name, shape]) => [name, defaultOf(shape)]),
		);

		expect(defaults).toStrictEqual(state);
	});
});

describe("describeShape", () => {
	it("names a boolean", () => {
		expect(describeShape(boolean())).toBe("a boolean");
	});
});
