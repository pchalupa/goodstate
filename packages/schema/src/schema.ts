import type { JSONSchemaDocument } from "./json-schema-document";
import { JSONSchemaExporter } from "./json-schema-exporter";
import { JSONSchemaImporter } from "./json-schema-importer";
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
		return JSONSchemaExporter.export(this.properties);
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
		return new Schema(JSONSchemaImporter.import(document));
	}

	public static is(value: unknown): value is Schema {
		return value instanceof Schema;
	}
}
