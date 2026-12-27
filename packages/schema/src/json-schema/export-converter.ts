import { isString } from "@goodstate/guards/is-string";

import { ArrayShape } from "../array-shape";
import { BooleanShape } from "../boolean-shape";
import { EnumerationShape } from "../enumeration-shape";
import { ShapeUnsupportedError } from "../errors/shape-unsupported-error";
import { NumberShape } from "../number-shape";
import { ObjectShape } from "../object-shape";
import type { Shape } from "../shape";
import { StringShape } from "../string-shape";
import { JSON_SCHEMA_DIALECT, type JSONSchemaDocument, type JSONSchemaNode } from "./json-schema-document";

/** Converter that writes shapes into a JSON Schema document, every node inline. */
export class ExportConverter {
	/** Exports root properties as a JSON Schema 2020-12 document. */
	public static export(properties: Record<string, Shape>): JSONSchemaDocument {
		const document: JSONSchemaDocument = {
			$schema: JSON_SCHEMA_DIALECT,
			type: "object",
			...ExportConverter.#exportProperties(properties),
		};

		return document;
	}

	/** Exports properties, all of them required. */
	static #exportProperties(properties: Record<string, Shape>): {
		properties: Record<string, JSONSchemaNode>;
		required: string[];
	} {
		const nodes = new Map<string, JSONSchemaNode>();
		const required = [];

		for (const key in properties) {
			const shape = properties[key];
			const property = ExportConverter.#exportShape(shape);

			required.push(key);
			nodes.set(key, property);
		}

		return { properties: Object.fromEntries(nodes), required };
	}

	/** Writes a shape's node with its annotations. */
	static #exportShape(shape: Shape): JSONSchemaNode {
		const annotations: Pick<Shape, "title" | "description"> = {};

		if (isString(shape.title)) annotations.title = shape.title;

		if (isString(shape.description)) annotations.description = shape.description;

		if (StringShape.is(shape)) return { type: "string", ...annotations };

		if (NumberShape.is(shape)) return { type: "number", ...annotations };

		if (BooleanShape.is(shape)) return { type: "boolean", ...annotations };

		if (EnumerationShape.is(shape)) return { type: "string", ...annotations, enum: [...shape.literals] };

		if (ObjectShape.is(shape)) {
			return { type: "object", ...annotations, ...ExportConverter.#exportProperties(shape.properties) };
		}

		if (ArrayShape.is(shape)) {
			return { type: "array", ...annotations, items: ExportConverter.#exportShape(shape.items) };
		}

		throw new ShapeUnsupportedError(shape.type);
	}
}
