import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import type { Schema } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import type { JSONPointer } from "json-p3";

import { InputInvalidError } from "../../errors/input-invalid-error";
import { isMutableArray } from "../../guards/is-mutable-array";
import { createValue } from "../create-value";
import { locate } from "../location";
import { describeShape, isScalar } from "../shapes";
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

		if (isScalar(shape) || (ArrayShape.is(shape) && isScalar(shape.items))) {
			const value = createValue(shape, this.#value);

			if (name === "id" && parent?.slot) this.assertUsableId(parent.slot, value, "value", parent.slot.index);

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
