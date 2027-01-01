import { isObject } from "@goodstate/guards/is-object";
import { ID } from "@goodstate/id";
import type { Schema } from "@goodstate/schema";
import { StringShape } from "@goodstate/schema/string-shape";
import type { JSONPointer } from "json-p3";

import { ValueInvalidError } from "../../errors/value-invalid-error";
import { createValue } from "../create-value";
import { locate } from "../location";
import { preview } from "../preview";
import { propertiesOf } from "../shapes";
import { Operation, type Outcome } from "./operation";
import { ReplaceOperation } from "./replace-operation";

/** Inserts a new element into an array, or writes a property as `replace` does. */
export class AddOperation extends Operation {
	public override readonly op = "add";

	readonly #value: unknown;

	constructor(path: JSONPointer, value: unknown) {
		super(path);

		this.#value = value;
	}

	public override apply(schema: Schema, draft: unknown): Outcome {
		const { path, slot } = locate(schema, draft, this.path, "new");

		if (slot) {
			const element = createValue(slot.shape.items, this.#value);

			if (StringShape.is(propertiesOf(slot.shape.items)?.id) && isObject(element)) {
				const { id } = element;

				if (id === "") {
					element.id = ID.create();
				} else if (slot.elements.some((other) => isObject(other) && other.id === id)) {
					throw new ValueInvalidError("value.id", `is ${preview(id)}, the id of another element in ${slot.path}.`);
				}
			}

			slot.elements.splice(slot.index, 0, element);

			return { path, value: structuredClone(element) };
		}

		return new ReplaceOperation(this.path, this.#value).apply(schema, draft);
	}
}
