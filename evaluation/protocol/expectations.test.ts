import { readFileSync } from "node:fs";
import { join } from "node:path";

import { isString } from "@goodstate/guards/is-string";
import { describe, expect, it } from "vitest";

import { expectations, expected, verdictNames } from "./expectations.ts";

const protocol = readFileSync(join(import.meta.dirname, "protocol.md"), "utf8");

/** Returns the `### Scenario` sections of `markdown` by id, each running up to the next heading of level 1 to 4. */
function scenarios(markdown: string): Map<string, string> {
	const found = new Map<string, string>();

	for (const part of markdown.split(/^(?=#{1,4} )/m)) {
		const id = /^### Scenario (\S+?):?\s/.exec(part)?.[1];

		if (isString(id)) found.set(id, part);
	}

	return found;
}

/** Returns the verdict names a scenario section lists, or `null` when it lists none. */
function listedVerdicts(section: string): string[] | null {
	const line = /^- \*\*Verdicts\.\*\* (.*)$/m.exec(section)?.[1] ?? "None";
	let names: string[] | null;

	if (line.startsWith("None")) {
		names = null;
	} else {
		const sentence = line.replaceAll(/\([^)]*\)/g, "").split(/\.(?:\s|$)/)[0] ?? "";

		names = [...sentence.matchAll(/`([^`]+)`/g)].map((match) => match[1] ?? "");
	}

	return names;
}

const sections = scenarios(protocol);

describe("protocol", () => {
	it("every scenario in protocol.md has expectations", () => {
		expect(sections.size).toBeGreaterThan(0);

		for (const id of sections.keys()) expect(() => expected(id), `scenario ${id}`).not.toThrow();
	});

	it("every expectation has a scenario in protocol.md", () => {
		expect(Object.keys(expectations).toSorted()).toStrictEqual([...sections.keys()].toSorted());
	});

	it("keeps the verdict names in sync with protocol.md", () => {
		const listed: Record<string, string[]> = {};

		for (const [id, section] of sections) {
			const names = listedVerdicts(section);

			if (names) listed[id] = names;
		}

		expect(verdictNames).toStrictEqual(listed);
	});

	it("throws for an unknown scenario id", () => {
		expect(() => expected("12")).toThrow("No expectations for scenario 12");
	});

	it("returns a copy, so a scenario cannot change the protocol's values", () => {
		const first = expected("3");

		first.A.ticket.status = "done";

		expect(expected("3").A.ticket.status).toBe("in-progress");
	});
});
