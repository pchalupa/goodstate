import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import { anything, newId, type Task } from "./tasks.ts";

interface Outcome {
	readonly state: unknown;
	readonly answer: unknown;
}

const mostProblems = 10;

function preview(value: unknown): string {
	const text = String(JSON.stringify(value));

	if (text.length > 120) return `${text.slice(0, 120)}…`;

	return text;
}

function nameOf(row: object): string {
	const { title, name, body, id } = { title: undefined, name: undefined, body: undefined, id: undefined, ...row };

	return preview(title ?? name ?? body ?? id);
}

function idsIn(value: unknown): unknown[] {
	if (isObject(value)) {
		return Object.entries(value).flatMap(([key, member]) => {
			if (key === "id") return [member];

			return idsIn(member);
		});
	}

	return [];
}

/** Ids only have to be unique within one list, as on the server. */
function checkIds(value: unknown, path = ""): string[] {
	const problems: string[] = [];

	if (isArray(value)) {
		const seen = new Set<unknown>();

		for (const [index, row] of value.entries()) {
			if (isObject(row) && "id" in row) {
				if (row.id === "") problems.push(`${path}/${index}/id is empty`);
				else if (seen.has(row.id)) problems.push(`${path}/${index}/id is the id of another row, ${row.id}`);

				seen.add(row.id);
			}
		}
	}

	if (isObject(value)) {
		for (const [key, member] of Object.entries(value)) problems.push(...checkIds(member, `${path}/${key}`));
	}

	return problems;
}

/** An id the expected board doesn't have counts as {@link newId}, and labels match in any order. */
function comparable(value: unknown, known: ReadonlySet<unknown>): unknown {
	if (isArray(value)) return value.map((entry) => comparable(entry, known));

	if (isObject(value)) {
		return Object.fromEntries(
			Object.entries(value).map(([key, member]) => {
				if (key === "id" && !known.has(member)) return [key, newId];

				if (key === "labels" && isArray(member)) return [key, member.map(String).toSorted()];

				return [key, comparable(member, known)];
			}),
		);
	}

	return value;
}

function differences(actual: unknown, expected: unknown, path = "", owner = ""): string[] {
	const place = `${path}${owner}`;

	if (expected === anything) {
		if (isString(actual)) return [];

		return [`${place} is ${preview(actual)}, not a text`];
	}

	if (isArray(actual) && isArray(expected)) {
		if (actual.length === expected.length) {
			return expected.flatMap((entry, index) => differences(actual[index], entry, `${path}/${index}`, owner));
		}

		return [`${place} has ${actual.length} entries, not ${expected.length}`];
	}

	if (isObject(actual) && isObject(expected)) {
		if (actual.id === expected.id) {
			const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
			let row = owner;

			if ("id" in expected) row = ` (${nameOf(expected)})`;

			return [...keys].flatMap((key) => differences(actual[key], expected[key], `${path}/${key}`, row));
		}

		if (nameOf(actual) === nameOf(expected)) {
			if (actual.id === newId) return [`${path} is a new ${nameOf(actual)}, not the one that was there`];

			return [`${path} is ${nameOf(actual)} with the id of another row`];
		}

		return [`${path} is ${nameOf(actual)}, not ${nameOf(expected)}`];
	}

	if (actual === expected) return [];

	return [`${place} is ${preview(actual)}, not ${preview(expected)}`];
}

/** An empty list is a pass. Lists in the answer match in any order. */
export function gradeRun(task: Task, { state, answer }: Outcome): string[] {
	const expected = task.board();

	task.meanwhile?.(expected);
	task.change?.(expected);

	const known = new Set(idsIn(expected));
	const board = [...checkIds(state), ...differences(comparable(state, known), comparable(expected, known))];
	const problems = board.slice(0, mostProblems);

	if (isObject(answer)) {
		for (const [key, wanted] of Object.entries(task.expected)) {
			const found = answer[key];
			let isRight = found === wanted;

			if (isArray(found) && isArray(wanted)) {
				isRight = JSON.stringify(found.map(String).toSorted()) === JSON.stringify(wanted.map(String).toSorted());
			}

			if (!isRight) problems.push(`answered ${key} ${preview(found)}, not ${preview(wanted)}`);
		}
	} else {
		problems.push("gave no answer");
	}

	if (board.length > mostProblems) problems.push(`and ${board.length - mostProblems} more`);

	return problems;
}
