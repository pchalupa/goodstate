import { EncodedEntityMalformedError } from "@goodstate/entities/errors/encoded-entity-malformed-error";
import { array, boolean, enumeration, number, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { describe, expect, it, vi } from "vitest";

import packageJson from "../package.json" with { type: "json" };
import { Backup } from "./backup";
import { BackupMalformedError } from "./errors/backup-malformed-error";
import { BackupSchemaMismatchError } from "./errors/backup-schema-mismatch-error";

describe("Backup.export", () => {
	const store = new Store(new Schema({ language: enumeration("en", "cs"), tags: array(object({ name: string() })) }));

	store.mutate((draft) => {
		draft.language = "cs";
		draft.tags.push({ name: "work" });
	});

	vi.useFakeTimers({ now: new Date("2026-12-15T14:02:11.000Z") });

	const text = Backup.export(store);
	const parsed = JSON.parse(text);

	vi.useRealTimers();

	it("writes the fields in order", () => {
		expect(Object.keys(parsed)).toStrictEqual(["$schema", "producer", "produced", "schema", "content"]);
	});

	it("identifies the format", () => {
		expect(parsed.$schema).toBe("https://goodstate.dev/schemas/backup/v1.json");
	});

	it("names the producer from package.json", () => {
		expect(parsed.producer).toStrictEqual({ name: "@goodstate/backup", version: packageJson.version });
	});

	it("writes produced as the current UTC time", () => {
		expect(parsed.produced).toBe("2026-12-15T14:02:11.000Z");
	});

	it("embeds the store's JSON Schema", () => {
		expect(parsed.schema).toStrictEqual(store.schema.toJSONSchema());
	});

	it("writes the store's encoded content unchanged", () => {
		expect(parsed.content).toStrictEqual(store.encode().data);
	});

	it("indents with tabs", () => {
		expect(text).toBe(JSON.stringify(JSON.parse(text), null, "\t"));
	});
});

describe("Backup.import", () => {
	const schema = new Schema({ language: enumeration("en", "cs"), tags: array(object({ name: string() })) });
	const source = new Store(schema);

	source.mutate((draft) => {
		draft.language = "cs";
		draft.tags.push({ name: "work" });
	});

	const text = Backup.export(source);
	const file = () => JSON.parse(text);
	const stringify = (value: unknown) => JSON.stringify(value);
	const withSchemaUrl = (url: string) => stringify({ ...file(), $schema: url });
	const without = (key: string) => {
		const { [key]: _, ...rest } = file();

		return stringify(rest);
	};
	const withEntry = (root: string, entry: unknown) =>
		stringify({ ...file(), content: { ...file().content, [root]: entry } });
	const withTimestamp = (root: string, timestamp: string) => {
		const content = file().content;

		content[root].metadata.timestamp = timestamp;

		return stringify({ ...file(), content });
	};
	const reorderKeys = (value: unknown): unknown => {
		if (Array.isArray(value)) return value.map(reorderKeys);

		if (typeof value !== "object" || value === null) return value;

		return Object.fromEntries(
			Object.entries(value)
				.toReversed()
				.map(([key, child]) => [key, reorderKeys(child)]),
		);
	};

	it("merges a backup into another store", () => {
		const target = new Store(schema);

		Backup.import(target, text);

		expect(target.encode().data).toStrictEqual(source.encode().data);
	});

	it("imports a backup of a fresh store", () => {
		const target = new Store(schema);

		expect(() => Backup.import(target, Backup.export(new Store(schema)))).not.toThrow();
	});

	it("keeps an edit made after the export", () => {
		const target = new Store(schema);

		Backup.import(target, text);
		target.mutate((draft) => {
			draft.tags[0].name = "home";
		});
		Backup.import(target, text);

		expect(JSON.stringify(target.encode().data)).toContain("home");
		expect(JSON.stringify(target.encode().data)).not.toContain("work");
	});

	it("imports a reformatted backup", () => {
		const target = new Store(schema);

		Backup.import(target, JSON.stringify(reorderKeys(file()), null, 2));

		expect(target.encode().data).toStrictEqual(source.encode().data);
	});

	it.each([
		["not JSON", "{"],
		["null", "null"],
		["an array", "[]"],
		["an unknown $schema", withSchemaUrl("https://goodstate.dev/schemas/backup/v2.json")],
		["no schema", without("schema")],
		["no content", without("content")],
		["an undecodable entry", withEntry("language", { nope: true })],
		["a malformed timestamp", withTimestamp("language", "yesterday")],
	])("throws BackupMalformedError for %s", (_, input) => {
		expect(() => Backup.import(new Store(schema), input)).toThrow(BackupMalformedError);
	});

	it("imports a backup whose schema lists properties and enum literals in another order", () => {
		const reordered = new Store(
			new Schema({ tags: array(object({ name: string() })), language: enumeration("cs", "en") }),
		);

		Backup.import(reordered, text);

		expect(reordered.query((state) => state.language)).toBe("cs");
		expect(reordered.query((state) => state.tags.map((tag) => tag.name))).toStrictEqual(["work"]);
	});

	it("throws BackupSchemaMismatchError for another schema", () => {
		const other = new Store(
			new Schema({ language: enumeration("en", "de"), notes: array(object({ name: string() })) }),
		);

		expect(() => Backup.import(new Store(schema), Backup.export(other))).toThrow(BackupSchemaMismatchError);
	});

	it("throws BackupSchemaMismatchError for a renamed property", () => {
		const other = new Store(
			new Schema({ language: enumeration("en", "cs"), tags: array(object({ title: string() })) }),
		);

		expect(() => Backup.import(new Store(schema), Backup.export(other))).toThrow(BackupSchemaMismatchError);
	});

	it("leaves the store unchanged when it throws", () => {
		const target = new Store(schema);
		const before = JSON.stringify(target.encode());

		expect(() => Backup.import(target, withEntry("language", { nope: true }))).toThrow(BackupMalformedError);
		expect(() => Backup.import(target, withTimestamp("language", "yesterday"))).toThrow(BackupMalformedError);
		expect(() => Backup.import(target, withEntry("tags", { nope: true }))).toThrow(BackupMalformedError);
		expect(JSON.stringify(target.encode())).toBe(before);
	});

	it("keeps the store's error as the cause", () => {
		const error = vi.fn();

		try {
			Backup.import(new Store(schema), withEntry("language", { nope: true }));
		} catch (thrown) {
			error(thrown);
		}

		expect(error.mock.calls[0]?.[0]).toHaveProperty("cause", expect.any(EncodedEntityMalformedError));
	});
});

describe("Backup.import schema compatibility", () => {
	const schema = new Schema({ name: string(), tags: array(object({ label: string() })) });
	const describedSchema = new Schema({
		name: string().describe("A name"),
		tags: array(object({ label: string() }).describe("A tag").entitle("Tag")).describe("Tags"),
	});
	const importInto = (expected: Schema, candidate: unknown) => () =>
		Backup.import(
			new Store(expected),
			JSON.stringify({ $schema: "https://goodstate.dev/schemas/backup/v1.json", schema: candidate, content: {} }),
		);

	it("accepts its own export", () => expect(importInto(schema, schema.toJSONSchema())).not.toThrow());
	it("ignores titles and descriptions", () => expect(importInto(schema, describedSchema.toJSONSchema())).not.toThrow());
	it("ignores key order", () => {
		const { $schema, type, properties, required } = schema.toJSONSchema();

		expect(importInto(schema, { required, properties, type, $schema })).not.toThrow();
	});
	it("ignores property order", () =>
		expect(
			importInto(new Schema({ a: number(), b: string() }), new Schema({ b: string(), a: number() }).toJSONSchema()),
		).not.toThrow());
	it("ignores enum literal order", () =>
		expect(
			importInto(new Schema({ l: enumeration("cs", "en") }), new Schema({ l: enumeration("en", "cs") }).toJSONSchema()),
		).not.toThrow());
	it("accepts a root property the store added", () =>
		expect(
			importInto(new Schema({ a: string(), b: string() }), new Schema({ a: string() }).toJSONSchema()),
		).not.toThrow());
	it("accepts a nested property the store added", () =>
		expect(
			importInto(
				new Schema({ tags: array(object({ label: string(), color: string() })) }),
				new Schema({ tags: array(object({ label: string() })) }).toJSONSchema(),
			),
		).not.toThrow());
	it("accepts an enum literal the store added", () =>
		expect(
			importInto(
				new Schema({ l: enumeration("en", "cs", "de") }),
				new Schema({ l: enumeration("en", "cs") }).toJSONSchema(),
			),
		).not.toThrow());
	it("refuses a root property the store doesn't declare", () =>
		expect(importInto(new Schema({ a: string() }), new Schema({ a: string(), b: string() }).toJSONSchema())).toThrow(
			BackupSchemaMismatchError,
		));
	it("refuses a nested property the store doesn't declare", () =>
		expect(
			importInto(
				new Schema({ description: object({ b: string() }) }),
				new Schema({ description: object({ a: string() }) }).toJSONSchema(),
			),
		).toThrow(BackupSchemaMismatchError));
	it("refuses an enum literal the store doesn't declare", () =>
		expect(
			importInto(new Schema({ l: enumeration("en") }), new Schema({ l: enumeration("en", "cs") }).toJSONSchema()),
		).toThrow(BackupSchemaMismatchError));
	it.each([
		["string to number", string(), number()],
		["number to boolean", number(), boolean()],
		["enum to string", enumeration("en"), string()],
		["string to enum", string(), enumeration("en")],
		["string to object", string(), object({ a: string() })],
		["object to array", object({ a: string() }), array(object({ a: string() }))],
		["array items", array(string()), array(number())],
		["nested array items", array(array(string())), array(array(number()))],
		["object in an array", array(object({ a: string() })), array(object({ a: number() }))],
	])("refuses a type changed from %s", (_, from, to) =>
		expect(importInto(new Schema({ title: to }), new Schema({ title: from }).toJSONSchema())).toThrow(
			BackupSchemaMismatchError,
		),
	);
	it("throws BackupMalformedError for a schema it can't read", () =>
		expect(importInto(schema, { ...schema.toJSONSchema(), type: "array" })).toThrow(BackupMalformedError));
	it("merges a backup from before the store added a property", () => {
		const older = new Store(new Schema({ tags: array(object({ label: string() })) }));

		older.mutate((draft) => {
			draft.tags.push({ label: "work" });
		});

		const target = new Store(new Schema({ tags: array(object({ label: string(), color: string() })) }));

		Backup.import(target, Backup.export(older));

		expect(target.query((state) => state.tags)).toStrictEqual([{ label: "work", color: "" }]);
	});
});
