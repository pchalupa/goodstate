import { ExportConverter } from "./json-schema/export-converter";
import { ImportConverter } from "./json-schema/import-converter";
import type { JSONSchemaDocument } from "./json-schema/json-schema-document";
import type { Shape } from "./shape";

/**
 * Defines the store's roots. A change syncs the entire root, so give independent data separate roots.
 *
 * @example
 * import { array, enumeration, object, Schema, string } from "@goodstate/schema";
 *
 * const schema = new Schema({
 * 	language: enumeration("en", "cs"),
 * 	tickets: array(object({ title: string() })),
 * });
 */
export class Schema<Properties extends Record<string, Shape> = Record<string, Shape>> {
	/** Root shapes keyed by name. */
	public readonly properties: Properties;

	constructor(properties: Properties) {
		this.properties = properties;
	}

	/**
	 * Exports JSON Schema 2020-12 with inline nodes and all properties required.
	 *
	 * @throws {ShapeUnsupportedError} For a custom shape.
	 *
	 * @example
	 * await writeFile("schema.json", JSON.stringify(schema.toJSONSchema()));
	 */
	public toJSONSchema(): JSONSchemaDocument {
		return ExportConverter.export(this.properties);
	}

	/**
	 * Reads the JSON Schema subset produced by `toJSONSchema()`.
	 *
	 * @throws {JSONSchemaUnsupportedError} For invalid or unsupported documents.
	 *
	 * @example
	 * const schema = Schema.fromJSONSchema(JSON.parse(await readFile("schema.json", "utf8")));
	 */
	public static fromJSONSchema(document: unknown): Schema {
		return new Schema(ImportConverter.import(document));
	}

	/**
	 * Checks for a `Schema` instance. An `ObjectShape` is a separate type.
	 *
	 * @example
	 * Schema.is(object({ title: string() })); // false
	 */
	public static is(value: unknown): value is Schema {
		return value instanceof Schema;
	}
}
