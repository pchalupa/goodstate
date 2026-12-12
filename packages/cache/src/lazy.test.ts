import { describe, expect, it, vi } from "vitest";

import { Lazy } from "./lazy";

describe("Lazy", () => {
	it("does not load until the value is read", () => {
		const load = vi.fn(() => ({ id: 1 }));
		const lazy = new Lazy(load);

		expect(load).not.toHaveBeenCalled();
		expect(lazy.value).toStrictEqual({ id: 1 });
	});

	it("loads once and returns the stored value", () => {
		const load = vi.fn(() => ({ id: 1 }));
		const lazy = new Lazy(load);
		const first = lazy.value;

		expect(lazy.value).toBe(first);
		expect(load).toHaveBeenCalledOnce();
	});

	it.each([0, "", false, undefined, null])("keeps the falsy value %j", (value) => {
		const load = vi.fn(() => value);
		const lazy = new Lazy(load);

		expect(lazy.value).toBe(value);
		expect(lazy.value).toBe(value);
		expect(load).toHaveBeenCalledOnce();
	});
});
