import { Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { fireEvent, render, within } from "@testing-library/react";
import { StrictMode } from "react";
import { describe, expect, it } from "vitest";

import Devtools from "./devtools";

describe("Devtools", () => {
	const schema = new Schema({ language: string() });

	const shadowRoot = () => document.querySelector("[data-goodstate-devtools]")?.shadowRoot;
	const container = () => {
		const element = shadowRoot()?.querySelector("[data-devtools]");

		if (!(element instanceof HTMLElement)) throw new TypeError("Devtools are not rendered");

		return element;
	};
	const devtools = () => within(container());
	const styles = () => {
		const [sheet] = shadowRoot()?.adoptedStyleSheets ?? [];

		return Array.from(sheet?.cssRules ?? [], (rule) => rule.cssText).join("\n");
	};

	it("starts closed with a labelled button that opens the store panel and closes it", () => {
		render(<Devtools store={new Store(schema)} />);

		expect(devtools().queryByRole("tree")).toBeNull();
		expect(devtools().getByRole("button", { name: "Open Goodstate DevTools" }).textContent).toBe("DevTools");

		fireEvent.click(devtools().getByRole("button", { name: "Open Goodstate DevTools" }));

		expect(devtools().getByRole("complementary", { name: "Goodstate DevTools" })).toBeDefined();
		expect(devtools().getByRole("tree")).toBeDefined();

		fireEvent.click(devtools().getByRole("button", { name: "Close" }));

		expect(devtools().queryByRole("tree")).toBeNull();
		expect(devtools().getByRole("button", { name: "Open Goodstate DevTools" })).toBeDefined();
	});

	it("opens the devtools in strict mode", () => {
		render(
			<StrictMode>
				<Devtools store={new Store(schema)} />
			</StrictMode>,
		);

		fireEvent.click(devtools().getByRole("button", { name: "Open Goodstate DevTools" }));

		expect(devtools().getByRole("tree")).toBeDefined();
	});

	it("styles every class it renders through the sheet its shadow root adopts", () => {
		render(<Devtools store={new Store(schema)} />);
		fireEvent.click(devtools().getByRole("button", { name: "Open Goodstate DevTools" }));

		const styled = new Set(Array.from(styles().matchAll(/\.([a-z][\w-]*)/g), ([, name]) => name));
		const rendered = Array.from(container().querySelectorAll("[class]"), (element) => element.className);

		expect(rendered.filter((name) => !styled.has(name))).toStrictEqual([]);
	});

	it("defines every token its styles use", () => {
		render(<Devtools store={new Store(schema)} />);

		const defined = new Set(Array.from(styles().matchAll(/(--[\w-]+)\s*:/g), ([, name]) => name));
		const used = Array.from(styles().matchAll(/var\((--[\w-]+)\)/g), ([, name]) => name);

		expect(used.filter((name) => !defined.has(name))).toStrictEqual([]);
	});
});
