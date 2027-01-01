import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import type { Schema } from "@goodstate/schema";
import type { JSONPointer } from "json-p3";

import { TestFailedError } from "../../errors/test-failed-error";
import { locate } from "../location";
import { preview } from "../preview";
import { Operation, type Outcome } from "./operation";

/** Fails the patch unless the value at a path equals the given one. */
export class TestOperation extends Operation {
	public override readonly op = "test";

	readonly #value: unknown;

	constructor(path: JSONPointer, value: unknown) {
		super(path);

		this.#value = value;
	}

	public override apply(schema: Schema, draft: unknown): Outcome {
		const { path, value } = locate(schema, draft, this.path);

		if (this.#isEqual(value, this.#value)) return { path };

		if (isObject(value)) throw new TestFailedError("the value differs from the one given.");

		throw new TestFailedError(`the value is ${preview(value)}, not ${preview(this.#value)}.`);
	}

	/** Tells whether two values are equal as JSON, whatever the order of an object's members. */
	#isEqual(first: unknown, second: unknown): boolean {
		if (isArray(first) && isArray(second)) {
			return first.length === second.length && first.every((element, index) => this.#isEqual(element, second[index]));
		}

		if (isPlainObject(first) && isPlainObject(second)) {
			const names = Object.keys(first);

			return (
				names.length === Object.keys(second).length &&
				names.every((name) => Object.hasOwn(second, name) && this.#isEqual(first[name], second[name]))
			);
		}

		return JSON.stringify(first) === JSON.stringify(second);
	}
}
