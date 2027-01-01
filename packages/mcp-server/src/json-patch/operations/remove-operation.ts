import type { Schema } from "@goodstate/schema";

import { InputInvalidError } from "../../errors/input-invalid-error";
import { locate } from "../location";
import { Operation, type Outcome } from "./operation";

/** Removes an array element. */
export class RemoveOperation extends Operation {
	public override readonly op = "remove";

	public override apply(schema: Schema, draft: unknown): Outcome {
		const { path, slot } = locate(schema, draft, this.path);

		if (slot) {
			slot.elements.splice(slot.index, 1);

			return { path };
		}

		throw new InputInvalidError(
			"remove needs an element of an array. A property can't be removed: replace it with its default instead.",
		);
	}
}
