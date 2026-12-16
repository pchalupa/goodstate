import { ExportConverter } from "./json-schema/export-converter";
import { ImportConverter } from "./json-schema/import-converter";
import type { JSONSchemaDocument } from "./json-schema/json-schema-document";
import type { Shape } from "./shape";

/**
 * Describes the root of a store's state. Each property is a root the store persists and syncs on its own.
 *
 * @example
 * const schema = new Schema({ language: enumeration("en", "cs"), tickets: array(object({ title: string() })) });
 */
export class Schema<Properties extends Record<string, Shape> = Record<string, Shape>> {
	public readonly properties: Properties;

	constructor(properties: Properties) {
		this.properties = properties;
	}

	/**
	 * Exports a JSON Schema 2020-12 document. Titled schemas move into `$defs`.
	 *
	 * @throws {SchemaTitleConflictError} When two different schemas share a title.
	 * @throws {ShapeUnsupportedError} When a shape isn't one of the built-in shapes.
	 *
	 * @example
	 * await writeFile("schema.json", JSON.stringify(schema.toJSONSchema()));
	 */
	public toJSONSchema(): JSONSchemaDocument {
		return ExportConverter.export(this.properties);
	}

	/**
	 * Builds a schema from a document `toJSONSchema` could have produced.
	 *
	 * @throws {JSONSchemaUnsupportedError} When the document uses anything a schema can't express.
	 *
	 * @example
	 * const schema = Schema.fromJSONSchema(JSON.parse(await readFile("schema.json", "utf8")));
	 */
	public static fromJSONSchema(document: unknown): Schema {
		return new Schema(ImportConverter.import(document));
	}

	public static is(value: unknown): value is Schema {
		return value instanceof Schema;
	}
}
