import { isMutableArray } from "@goodstate/guards/is-mutable-array";
import { isObject } from "@goodstate/guards/is-object";
import type { Schema, Shape } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { JSONPointer } from "json-p3";

import { PathUnresolvedError } from "../errors/path-unresolved-error";
import { describeShape, propertiesOf } from "./shapes";

/** A place in an array of the state: of an element it has, or of one an operation is about to add. */
interface Slot {
	/** Path of the array. */
	readonly path: string;
	readonly shape: ArrayShape<Shape>;
	readonly elements: unknown[];
	readonly index: number;
}

/** A value in the state, with its path and its shape. */
export interface Location {
	readonly path: string;
	readonly shape: Schema | Shape;
	readonly value: unknown;
	/** The value that holds it, absent at the state. */
	readonly parent?: Location;
	/** Its name when it is a property. */
	readonly name?: string;
	/** Its place when it is an array element. */
	readonly slot?: Slot;
}

const indexPattern = /^(0|[1-9]\d*)$/;

/** Finds what a path names, walking the schema and the state together: a value, or with `"new"` the place of a new element. */
export function locate(
	schema: Schema,
	state: unknown,
	{ tokens }: JSONPointer,
	last: "value" | "new" = "value",
): Location {
	let location: Location = { path: "", shape: schema, value: state };

	for (const [depth, token] of tokens.entries()) {
		const { shape, value } = location;
		const properties = propertiesOf(shape);
		const below = `${location.path}${JSONPointer.encode([token])}`;

		if (properties) {
			if (Object.hasOwn(properties, token) && isObject(value)) {
				location = { path: below, shape: properties[token], value: value[token], parent: location, name: token };
			} else {
				throw new PathUnresolvedError(
					below,
					`unknown property "${token}". Properties: ${Object.keys(properties).join(", ")}.`,
				);
			}
		} else if (ArrayShape.is(shape) && isMutableArray(value)) {
			const { length } = value;
			const isNew = last === "new" && depth === tokens.length - 1;
			let index = Number.NaN;
			let count = length;
			let advice = "";

			if (indexPattern.test(token)) index = Number(token);

			if (isNew) {
				if (token === "-") index = length;

				count = length + 1;
				advice = ` A new element goes at an index up to ${length}, or at -.`;
			}

			if (index < count) {
				const slot = { path: location.path, shape, elements: value, index };

				location = {
					path: `${location.path}/${index}`,
					shape: shape.items,
					value: value[index],
					parent: location,
					slot,
				};
			} else {
				throw new PathUnresolvedError(
					below,
					`"${token}" is not an index in ${location.path}, which has length ${length}.${advice}`,
				);
			}
		} else {
			throw new PathUnresolvedError(below, `${location.path} is ${describeShape(shape)} and has nothing below it.`);
		}
	}

	return location;
}
