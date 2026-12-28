import { describe, expect, it } from "vitest";

describe("css", () => {
	it("collects rules registered before and after the sheet exists into one shared sheet", async () => {
		const { css, getStyleSheet } = await import("./css");

		css`
			.first {
				color: red;
			}
		`;
		css`
			.second {
				color: green;
			}
		`;

		const sheet = getStyleSheet();

		expect(sheet.cssRules).toHaveLength(2);

		css`
			.late {
				color: blue;
			}
		`;

		expect(getStyleSheet()).toBe(sheet);
		expect(sheet.cssRules).toHaveLength(3);
	});
});
