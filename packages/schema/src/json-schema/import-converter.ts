import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";

import { ArrayShape } from "../array-shape";
import { BooleanShape } from "../boolean-shape";
import { EnumerationShape } from "../enumeration-shape";
import { JSONSchemaUnsupportedError } from "../errors/json-schema-unsupported-error";
import { NumberShape } from "../number-shape";
import { ObjectShape } from "../object-shape";
import type { Shape } from "../shape";
import { StringShape } from "../string-shape";
import { JSON_SCHEMA_DIALECT } from "./json-schema-document";

/** Reads shapes back from a document `ExportConverter` could have written. */
export class ImportConverter {
	/**
	 * Imports root properties from a JSON Schema 2020-12 document.
	 *
	 * @throws {JSONSchemaUnsupportedError} When the document uses anything a schema can't express.
	 */
	public static import(document: unknown): Record<string, Shape> {
		if (!isPlainObject(document) || document.$schema !== JSON_SCHEMA_DIALECT || document.type !== "object") {
			throw new JSONSchemaUnsupportedError(`Expected a "${JSON_SCHEMA_DIALECT}" document of type "object"`);
		}

		ImportConverter.assertOnlyKeywords(document, ["$schema", "type", "properties", "required"]);

		return ImportConverter.importProperties(document);
	}

	/** Imports properties, checking that `required` lists each of them once. */
	private static importProperties({ properties, required }: Record<string, unknown>): Record<string, Shape> {
		if (!isPlainObject(properties)) throw new JSONSchemaUnsupportedError('Expected "properties" to be an object');

		const keys = Object.keys(properties);

		if (!isArray(required) || required.length !== keys.length || !keys.every((key) => required.includes(key))) {
			throw new JSONSchemaUnsupportedError('Expected "required" to list every property once');
		}

		const shapes = new Map<string, Shape>();

		for (const key of keys) shapes.set(key, ImportConverter.importNode(properties[key]));

		return Object.fromEntries(shapes);
	}

	/** Reads a node's shape with its annotations. */
	private static importNode(node: unknown): Shape {
		if (!isPlainObject(node)) throw new JSONSchemaUnsupportedError("Expected a schema object");

		const { title, description, ...keywords } = node;

		if ("title" in node && !isString(title)) throw new JSONSchemaUnsupportedError('Expected "title" to be a string');

		if ("description" in node && !isString(description)) {
			throw new JSONSchemaUnsupportedError('Expected "description" to be a string');
		}

		const shape = ImportConverter.importShape(keywords);

		if (isString(title)) shape.entitle(title);

		if (isString(description)) shape.describe(description);

		return shape;
	}

	/** Builds the shape a node's `type` names. */
	private static importShape(keywords: Record<string, unknown>): Shape {
		switch (keywords.type) {
			case "string":
				if (!("enum" in keywords)) {
					ImportConverter.assertOnlyKeywords(keywords, ["type"]);

					return new StringShape();
				}

				ImportConverter.assertOnlyKeywords(keywords, ["type", "enum"]);

				if (isArray(keywords.enum)) {
					const [first, ...rest] = keywords.enum;

					if (isString(first) && rest.every(isString)) return new EnumerationShape([first, ...rest]);
				}

				throw new JSONSchemaUnsupportedError('Expected "enum" to list strings');
			case "number":
				ImportConverter.assertOnlyKeywords(keywords, ["type"]);

				return new NumberShape();
			case "boolean":
				ImportConverter.assertOnlyKeywords(keywords, ["type"]);

				return new BooleanShape();
			case "object":
				ImportConverter.assertOnlyKeywords(keywords, ["type", "properties", "required"]);

				return new ObjectShape(ImportConverter.importProperties(keywords));
			case "array":
				ImportConverter.assertOnlyKeywords(keywords, ["type", "items"]);

				return new ArrayShape(ImportConverter.importNode(keywords.items));
			default:
				throw new JSONSchemaUnsupportedError(`Unsupported type ${JSON.stringify(keywords.type)}`);
		}
	}

	/** Rejects any keyword outside `allowed`. */
	private static assertOnlyKeywords(value: Record<string, unknown>, allowed: string[]): void {
		for (const key of Object.keys(value)) {
			if (!allowed.includes(key)) throw new JSONSchemaUnsupportedError(`Unsupported keyword "${key}"`);
		}
	}
}
