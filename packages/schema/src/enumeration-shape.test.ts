import { describe, expectTypeOf, it } from "vitest";

import { enumeration, type Infer, type UndeclaredLiteral } from ".";

describe("EnumerationShape", () => {
	it("infers its literals and undeclared ones, but no other string", () => {
		const status = enumeration("todo", "in-progress", "done");

		expectTypeOf<Infer<typeof status>>().toEqualTypeOf<"todo" | "in-progress" | "done" | UndeclaredLiteral>();
		expectTypeOf<UndeclaredLiteral>().toExtend<string>();
		expectTypeOf<"review">().not.toExtend<Infer<typeof status>>();
		expectTypeOf<string>().not.toExtend<Infer<typeof status>>();
	});

	it("requires at least one value", () => {
		expectTypeOf<[]>().not.toExtend<Parameters<typeof enumeration>[0]>();
		expectTypeOf<[number]>().not.toExtend<Parameters<typeof enumeration>[0]>();
	});
});
