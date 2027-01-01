import type { Schema } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { BooleanShape } from "@goodstate/schema/boolean-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { NumberShape } from "@goodstate/schema/number-shape";
import { ObjectShape } from "@goodstate/schema/object-shape";
import { Shape } from "@goodstate/schema/shape";
import { StringShape } from "@goodstate/schema/string-shape";

/** Returns the value a shape has before anything is written to it, as the store would fill it in. */
export function defaultOf(shape: Shape): unknown {
	if (StringShape.is(shape)) return "";

	if (NumberShape.is(shape)) return 0;

	if (BooleanShape.is(shape)) return false;

	if (EnumerationShape.is(shape)) return shape.literals[0];

	if (ArrayShape.is(shape)) return [];

	const properties = propertiesOf(shape) ?? {};

	return Object.fromEntries(Object.entries(properties).map(([name, property]) => [name, defaultOf(property)]));
}

/** Returns the properties of a schema or an object shape, and nothing for any other shape. */
export function propertiesOf(shape: Schema | Shape): Record<string, Shape> | undefined {
	if (ObjectShape.is(shape)) return shape.properties;

	if (Shape.is(shape)) return undefined;

	return shape.properties;
}

/** Names a shape for an error message, such as `a string` or `one of "en", "cs"`. */
export function describeShape(shape: Schema | Shape): string {
	if (StringShape.is(shape)) return "a string";

	if (NumberShape.is(shape)) return "a number";

	if (BooleanShape.is(shape)) return "a boolean";

	if (EnumerationShape.is(shape)) return `one of ${shape.literals.map((literal) => `"${literal}"`).join(", ")}`;

	if (ArrayShape.is(shape)) return "an array";

	return "an object";
}
