import { describe, expect, it, vi } from "vitest";

import { Lazy } from "./lazy";

describe("Lazy", () => {
	it("loads once on first use and returns the stored value", () => {
		const load = vi.fn(() => ({ id: 1 }));
		const lazy = new Lazy(load);

		expect(load).not.toHaveBeenCalled();

		const first = lazy.ensure();

		expect(first).toStrictEqual({ id: 1 });
		expect(lazy.ensure()).toBe(first);
		expect(load).toHaveBeenCalledOnce();
	});

	it.each([undefined, null])("keeps the empty value %j", (value) => {
		const load = vi.fn(() => value);
		const lazy = new Lazy(load);

		lazy.ensure();

		expect(lazy.ensure()).toBe(value);
		expect(load).toHaveBeenCalledOnce();
	});
});
