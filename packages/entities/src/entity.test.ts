import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import type { Encoded } from "./codable";
import { Entity, type InferValueType } from "./entity";
import { EntityMismatchError } from "./errors/entity-mismatch-error";
import type { LWWRegister } from "./kinds/lww-register";

describe("Entity", () => {
	afterEach(() => vi.restoreAllMocks());

	class TestEntity extends Entity<string> {
		#value: string;

		constructor(value: string, key?: string) {
			super("test", key);

			this.#value = value;
		}

		public get current(): string {
			return this.#value;
		}

		public set current(value: string) {
			this.#value = value;
			this.didChange();
		}

		public merge(): this {
			return this;
		}

		public derive(): this {
			return this;
		}

		public encode(): Encoded<string> {
			return { key: this.key, data: this.#value, metadata: { kind: this.kind } };
		}
	}

	it("reports a change to its delegate", () => {
		const entity = new TestEntity("initial");
		const delegate = { entityDidChange: vi.fn() };

		entity.delegate = delegate;
		entity.current = "updated";

		expect(delegate.entityDidChange).toHaveBeenCalledExactlyOnceWith(entity, undefined);
		expect(entity.revision).toBe(1);
	});

	it("writes the value through set", () => {
		const entity = new TestEntity("initial");

		entity.set((current) => `${current} updated`);

		expect(entity.current).toBe("initial updated");
	});

	it("serializes entity", () => {
		const entity = new TestEntity("initial");

		expect(JSON.stringify(entity)).toMatchInlineSnapshot(`""initial""`);
	});

	it("guards any entity type", () => {
		expect(Entity.is(new TestEntity("value"))).toBeTruthy();
		expect(Entity.is({ key: "key", current: "value" })).toBeFalsy();
	});

	it("asserts any entity type", () => {
		expect(() => Entity.assert(new TestEntity("value"))).not.toThrow();
		expect(() => Entity.assert({ key: "key", current: "value" })).toThrow(new EntityMismatchError("Entity"));
	});

	it("infers entity values", () => {
		expectTypeOf<InferValueType<Entity<{ title: LWWRegister<string> }>>>().toEqualTypeOf<{ title: string }>();
		expectTypeOf<InferValueType<Entity<string>>>().toEqualTypeOf<string>();
		expectTypeOf<InferValueType<Entity>>().toBeUnknown();
		expectTypeOf<InferValueType<string>>().toEqualTypeOf<string>();
	});
});
