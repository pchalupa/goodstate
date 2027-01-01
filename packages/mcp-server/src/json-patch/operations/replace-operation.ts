import { isArray } from "@goodstate/guards/is-array";
import { isMutableArray } from "@goodstate/guards/is-mutable-array";
import { isObject } from "@goodstate/guards/is-object";
import type { Schema } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { BooleanShape } from "@goodstate/schema/boolean-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { NumberShape } from "@goodstate/schema/number-shape";
import { StringShape } from "@goodstate/schema/string-shape";
import type { JSONPointer } from "json-p3";

import { InputInvalidError } from "../../errors/input-invalid-error";
import { createValue } from "../create-value";
import { locate } from "../location";
import { describeShape } from "../shapes";
import { Operation, type Outcome } from "./operation";

/** Writes a scalar or an array of scalars whole. */
export class ReplaceOperation extends Operation {
	public override readonly op = "replace";

	readonly #value: unknown;

	constructor(path: JSONPointer, value: unknown) {
		super(path);

		this.#value = value;
	}

	public override apply(schema: Schema, draft: unknown): Outcome {
		const { path, shape, value: current, parent, name, slot } = locate(schema, draft, this.path);
		let leaf = shape;

		if (ArrayShape.is(shape)) leaf = shape.items;

		if (StringShape.is(leaf) || NumberShape.is(leaf) || BooleanShape.is(leaf) || EnumerationShape.is(leaf)) {
			const value = createValue(shape, this.#value);

			if (isMutableArray(current) && isArray(value)) {
				current.splice(0, current.length, ...value);
			} else if (slot) {
				slot.elements.splice(slot.index, 1, value);
			} else if (isObject(parent?.value) && name !== undefined) {
				parent.value[name] = value;
			}

			return { path };
		}

		throw new InputInvalidError(
			`${path || "The state"} is ${describeShape(shape)}, and only a scalar or an array of scalars can be written whole. Edit its properties or its elements one at a time.`,
		);
	}
}
