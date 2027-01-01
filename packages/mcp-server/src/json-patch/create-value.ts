import { isArray } from "@goodstate/guards/is-array";
import { isBoolean } from "@goodstate/guards/is-boolean";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import { ID } from "@goodstate/id";
import type { Schema, Shape } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { BooleanShape } from "@goodstate/schema/boolean-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { NumberShape } from "@goodstate/schema/number-shape";
import { StringShape } from "@goodstate/schema/string-shape";

import { ValueInvalidError } from "../errors/value-invalid-error";
import { preview } from "./preview";
import { defaultOf, describeShape, propertiesOf } from "./shapes";

/** Returns a value as new data of a shape, with defaults for what it leaves out and an `id` where a row's is empty. */
export function createValue(shape: Schema | Shape, value: unknown, trail = "value"): unknown {
	const properties = propertiesOf(shape);

	if (properties && isPlainObject(value)) {
		const given = new Map(Object.entries(value));

		for (const name of given.keys()) {
			if (Object.hasOwn(properties, name)) continue;

			throw new ValueInvalidError(
				trail,
				`has an unknown property "${name}". Properties: ${Object.keys(properties).join(", ")}.`,
			);
		}

		return Object.fromEntries(
			Object.entries(properties).map(([name, property]) => {
				if (given.has(name)) return [name, createValue(property, given.get(name), `${trail}.${name}`)];

				return [name, defaultOf(property)];
			}),
		);
	}

	if (ArrayShape.is(shape) && isArray(value)) {
		return value.map((row, index) => {
			const item = createValue(shape.items, row, `${trail}[${index}]`);

			if (StringShape.is(propertiesOf(shape.items)?.id) && isPlainObject(item) && item.id === "") item.id = ID.create();

			return item;
		});
	}

	if (StringShape.is(shape) && isString(value)) return value;

	if (NumberShape.is(shape) && typeof value === "number" && Number.isFinite(value)) return value;

	if (BooleanShape.is(shape) && isBoolean(value)) return value;

	if (EnumerationShape.is(shape) && isString(value) && shape.literals.includes(value)) return value;

	throw new ValueInvalidError(trail, `must be ${describeShape(shape)}, not ${preview(value)}.`);
}
