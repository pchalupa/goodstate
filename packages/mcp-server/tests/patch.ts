import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import type { Store } from "@goodstate/store";
import { JSONPointer } from "json-p3";

import { locate } from "../src/json-patch/location";
import { MutateTool } from "../src/tools/mutate-tool";
import { schema } from "./board";

export function apply(store: Store, patch: readonly unknown[]): readonly unknown[] {
	const { structuredContent } = new MutateTool(store).call({ patch });

	if (isPlainObject(structuredContent) && isArray(structuredContent.operations)) return structuredContent.operations;

	throw new Error("The mutate tool returned no operations");
}

export function read(store: Store, path: string): unknown {
	return store.query((state) => locate(schema, state, JSONPointer.fromString(path)).value);
}
