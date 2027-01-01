import { isObject } from "@goodstate/guards/is-object";
import type { Schema } from "@goodstate/schema";
import type { JSONPointer } from "json-p3";

import { createItem } from "../create-value";
import { locate } from "../location";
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
			const element = createItem(slot.shape, this.#value);

			if (isObject(element)) this.assertUsableId(slot, element.id, "value.id");

			slot.elements.splice(slot.index, 0, element);

			return { path, value: this.copyOf(element) };
		}

		return new ReplaceOperation(this.path, this.#value).apply(schema, draft);
	}
}
