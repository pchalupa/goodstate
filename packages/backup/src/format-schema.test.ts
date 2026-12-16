import { array, enumeration, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { Ajv2020 } from "ajv/dist/2020";
import { describe, expect, it } from "vitest";

import formatSchema from "../schemas/v1.json" with { type: "json" };
import { Backup } from "./backup";

const validate = new Ajv2020({ strict: true, validateFormats: false }).compile(formatSchema);

function createStore() {
	const store = new Store(
		new Schema({
			language: enumeration("en", "cs"),
			profile: object({ name: string() }),
			tags: array(object({ name: string() })),
		}),
	);

	store.mutate((draft) => {
		draft.language = "cs";
		draft.profile.name = "Ada";
		draft.tags.push({ name: "work" }, { name: "home" });
	});
	store.mutate((draft) => {
		draft.tags.splice(0, 1);
	});

	return store;
}

function createFile() {
	return JSON.parse(Backup.export(createStore()));
}

describe("format schema v1", () => {
	it("identifies itself by the format URL", () => {
		expect(formatSchema.$id).toBe("https://goodstate.dev/schemas/backup/v1.json");
	});

	it("accepts an export of every entity kind", () => {
		const file = createFile();

		expect(file.content.tags.metadata.tombstones).toHaveLength(1);
		expect(validate(file)).toBe(true);
	});

	it("rejects an unknown top-level field", () => {
		expect(validate({ ...createFile(), extra: 1 })).toBe(false);
	});

	it("rejects an entity of an unknown kind", () => {
		const file = createFile();

		file.content.language.metadata.kind = "Counter";

		expect(validate(file)).toBe(false);
	});

	it("rejects a malformed timestamp", () => {
		const file = createFile();

		file.content.language.metadata.timestamp = "yesterday";

		expect(validate(file)).toBe(false);
	});

	it.each([
		["an offset", "2026-12-15T15:02:11.000+01:00+00000+replica"],
		["no milliseconds", "2026-12-15T14:02:11Z+00000+replica"],
		["no seconds", "2026-12-15T14:02Z+00000+replica"],
		["a six-digit year", "+002026-12-15T14:02:11.000Z+00000+replica"],
	])("accepts a re-export of a timestamp with %s", (_, timestamp) => {
		const file = createFile();
		const store = new Store(createStore().schema);

		file.content.language.metadata.timestamp = timestamp;
		Backup.import(store, JSON.stringify(file));

		const exported = JSON.parse(Backup.export(store));

		expect(exported.content.language.metadata.timestamp).toBe(timestamp);
		expect(validate(exported)).toBe(true);
	});

	it("rejects a file of another format", () => {
		expect(validate({ ...createFile(), $schema: "https://goodstate.dev/schemas/backup/v2.json" })).toBe(false);
	});
});
