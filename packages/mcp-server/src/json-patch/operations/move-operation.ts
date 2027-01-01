import type { Schema } from "@goodstate/schema";
import type { JSONPointer } from "json-p3";

import { InputInvalidError } from "../../errors/input-invalid-error";
import { locate } from "../location";
import { AddOperation } from "./add-operation";
import { Operation, type Outcome } from "./operation";

/** Moves an array element: back into its own array it stays the draft's own row, anywhere else it is added as a copy. */
export class MoveOperation extends Operation {
	public override readonly op = "move";

	readonly #from: JSONPointer;

	constructor(path: JSONPointer, from: JSONPointer) {
		super(path);

		this.#from = from;
	}

	public override apply(schema: Schema, draft: unknown): Outcome {
		const { slot: source } = locate(schema, draft, this.#from);

		if (this.path.isRelativeTo(this.#from)) {
			throw new InputInvalidError("move can't put a value inside itself: from is a prefix of path.");
		}

		if (source) {
			const [element] = source.elements.splice(source.index, 1);
			const { path, slot } = locate(schema, draft, this.path, "new");

			if (slot?.elements === source.elements) {
				slot.elements.splice(slot.index, 0, element);

				return { path };
			}

			return new AddOperation(this.path, this.copyOf(element)).apply(schema, draft);
		}

		throw new InputInvalidError("move needs an element of an array as from. A property can't be taken out.");
	}
}
