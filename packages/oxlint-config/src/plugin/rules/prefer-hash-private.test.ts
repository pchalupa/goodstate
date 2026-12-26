import { ruleTester } from "../rule-tester.ts";
import { preferHashPrivate } from "./prefer-hash-private.ts";

ruleTester.run("prefer-hash-private", preferHashPrivate, {
	valid: [
		"class Counter { #count = 0; }",
		"class Counter { #increment() {} }",
		"class Counter { protected count = 0; }",
		"class Counter { private constructor() {} }",
	],
	invalid: [
		{ code: "class Counter { private count = 0; }", errors: [{ messageId: "preferHashPrivate" }] },
		{ code: "class Counter { private increment() {} }", errors: [{ messageId: "preferHashPrivate" }] },
		{ code: "class Counter { private get count() { return 0; } }", errors: [{ messageId: "preferHashPrivate" }] },
		{ code: "class Counter { private static instances = 0; }", errors: [{ messageId: "preferHashPrivate" }] },
		{ code: "class Counter { constructor(private count: number) {} }", errors: [{ messageId: "preferHashPrivate" }] },
	],
});
