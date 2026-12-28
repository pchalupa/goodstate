import { ruleTester } from "../rule-tester.ts";
import { noStaticPrivateThroughThis } from "./no-static-private-through-this.ts";

ruleTester.run("no-static-private-through-this", noStaticPrivateThroughThis, {
	valid: [
		"class Registry { static #items = []; static add(item) { Registry.#items.push(item); } }",
		"class Registry { #items = []; add(item) { this.#items.push(item); } }",
		"class Registry { static items = []; static add(item) { this.items.push(item); } }",
		"class Registry { static #items = []; static #copy = this.#items; }",
		'class Registry { static #key = "item"; [this.#key] = 1; }',
		"class Registry { static #items = []; static add() { return function () { return this.#items; }; } }",
		"class Registry { static #items = []; static add() { function read() { return this.#items; } return read; } }",
		'class Registry { static #key = "item"; static make() { return class { static { this.#key; } }; } }',
		'class Registry { static #key = "item"; static make() { return class { ["value"] = this.#key; }; } }',
		'class Registry { static #key = "item"; static make() { return class { accessor value = this.#key; }; } }',
	],
	invalid: [
		{
			code: "class Registry { static #items = []; static add(item) { this.#items.push(item); } }",
			errors: [{ messageId: "noStaticPrivateThroughThis" }],
		},
		{
			code: "class Registry { static #items = []; static get size() { return this.#items.length; } }",
			errors: [{ messageId: "noStaticPrivateThroughThis" }],
		},
		{
			code: 'class Registry { static #key = "item"; static make() { return class { [this.#key] = 1; }; } }',
			errors: [{ messageId: "noStaticPrivateThroughThis" }],
		},
		{
			code: 'class Registry { static #key = "item"; static make() { return class { accessor [this.#key] = 1; }; } }',
			errors: [{ messageId: "noStaticPrivateThroughThis" }],
		},
		{
			code: "class Registry { static #items = []; static each(callback) { return () => this.#items.forEach(callback); } }",
			errors: [{ messageId: "noStaticPrivateThroughThis" }],
		},
	],
});
