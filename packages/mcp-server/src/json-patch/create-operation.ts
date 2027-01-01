import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { isString } from "@goodstate/guards/is-string";
import { JSONPointer } from "json-p3";

import { InputInvalidError } from "../errors/input-invalid-error";
import { AddOperation } from "./operations/add-operation";
import { MoveOperation } from "./operations/move-operation";
import type { Operation } from "./operations/operation";
import { RemoveOperation } from "./operations/remove-operation";
import { ReplaceOperation } from "./operations/replace-operation";
import { TestOperation } from "./operations/test-operation";

/** Builds the operation an entry of a patch describes, ignoring the members it doesn't use. */
export function createOperation(entry: unknown, trail: string): Operation {
	if (isPlainObject(entry)) {
		const { op, path, from, value } = entry;

		if (isString(path) && (path === "" || path.startsWith("/"))) {
			const pointer = JSONPointer.fromString(path);

			if (value === undefined && (op === "add" || op === "replace" || op === "test")) {
				throw new InputInvalidError(`${trail}.value is missing`);
			}

			switch (op) {
				case "add":
					return new AddOperation(pointer, value);
				case "remove":
					return new RemoveOperation(pointer);
				case "replace":
					return new ReplaceOperation(pointer, value);
				case "move":
					if (isString(from) && (from === "" || from.startsWith("/"))) {
						return new MoveOperation(pointer, JSONPointer.fromString(from));
					}

					throw new InputInvalidError(`${trail}.from must be a string that is empty or starts with "/"`);
				case "test":
					return new TestOperation(pointer, value);
				default:
					throw new InputInvalidError(`${trail}.op must be "add", "remove", "replace", "move" or "test"`);
			}
		}

		throw new InputInvalidError(`${trail}.path must be a string that is empty or starts with "/"`);
	}

	throw new InputInvalidError(`${trail} must be an object`);
}
