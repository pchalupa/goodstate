import type { Schema } from "@goodstate/schema";
import type { JSONPointer } from "json-p3";

/** `path` is where the target is right after the operation. A later one can shift it. */
export interface Outcome {
	readonly path: string;
	readonly value?: unknown;
}

/** Edits the draft in place, because the store takes a copied row for a new one. */
export abstract class Operation {
	public abstract readonly op: "add" | "remove" | "replace" | "move" | "test";

	public readonly path: JSONPointer;

	constructor(path: JSONPointer) {
		this.path = path;
	}

	public abstract apply(schema: Schema, draft: unknown): Outcome;
}
