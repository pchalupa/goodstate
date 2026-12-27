import { ExportConverter } from "./json-schema/export-converter";
import { ImportConverter } from "./json-schema/import-converter";
import type { JSONSchemaDocument } from "./json-schema/json-schema-document";
import type { Shape } from "./shape";

/**
 * Description of a store's whole state, whose properties are roots that the store persists and syncs separately.
 *
 * A root is the unit of sync: any change to a root sends the whole root to other replicas, so give independent parts
 * of the state their own roots.
 *
 * @example
 * import { array, enumeration, object, Schema, string } from "@goodstate/schema";
 *
 * const schema = new Schema({ language: enumeration("en", "cs"), tickets: array(object({ title: string() })) });
 */
export class Schema<Properties extends Record<string, Shape> = Record<string, Shape>> {
	/** Shapes of the roots, keyed by root name. */
	public readonly properties: Properties;

	constructor(properties: Properties) {
		this.properties = properties;
	}

	/**
	 * Returns the schema as a JSON Schema 2020-12 document, with every property required and every node inline.
	 *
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

	/**
	 * Returns whether `value` is a {@link Schema} instance rather than an object shape or a look-alike plain object.
	 *
	 * @example
	 * Schema.is(object({ title: string() })); // false
	 */
	public static is(value: unknown): value is Schema {
		return value instanceof Schema;
	}
}
