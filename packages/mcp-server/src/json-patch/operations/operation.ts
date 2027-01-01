import type { Schema } from "@goodstate/schema";
import type { JSONPointer } from "json-p3";

/** What applying one operation gives back: where its target is, and the element it added, if any. */
export interface Outcome {
	readonly path: string;
	readonly value?: unknown;
}

/** Base class of the operations of a JSON Patch, each applied to a draft as an edit in place. */
export abstract class Operation {
	public abstract readonly op: "add" | "remove" | "replace" | "move" | "test";

	public readonly path: JSONPointer;

	constructor(path: JSONPointer) {
		this.path = path;
	}

	/** Edits the draft, or throws an error whose message is written for the agent. */
	public abstract apply(schema: Schema, draft: unknown): Outcome;
}
