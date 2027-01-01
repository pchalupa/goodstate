import { isObject } from "@goodstate/guards/is-object";
import { describe, expect, it, vi } from "vitest";

import { createTaskStore } from "./task-store.ts";
import { findTask } from "./tasks.ts";

/** Creates the store of a task and collects every state it saves. */
function open(id: string) {
	const saved: unknown[] = [];
	const store = createTaskStore(findTask(id), (state) => saved.push(state));

	return { saved, store };
}

/** Counts how often a state mentions a text. */
const mentions = (state: unknown, text: string) => JSON.stringify(state).split(text).length - 1;

describe("createTaskStore", () => {
	it("saves the task's board at once, and again after every change", () => {
		const { saved, store } = open("login-bug");

		expect(saved).toStrictEqual([findTask("login-bug").board()]);

		store.mutate((draft) => {
			if (isObject(draft)) draft.language = "cs";
		});

		expect(saved).toStrictEqual([findTask("login-bug").board(), { ...findTask("login-bug").board(), language: "cs" }]);
	});

	it("takes in the other replica's edit right before the first patch, and only then", () => {
		const { saved, store } = open("stale-status");
		const seen = vi.fn();

		expect(mentions(saved.at(-1), "Renew the domain")).toBe(0);

		store.mutate((draft) => seen(mentions(draft, "Renew the domain")));
		store.mutate((draft) => seen(mentions(draft, "Renew the domain")));

		expect(seen.mock.calls).toStrictEqual([[1], [1]]);
		expect(mentions(saved.at(-1), "Renew the domain")).toBe(1);
	});

	it("keeps the other replica's edit when the agent's patch is refused", () => {
		const { saved, store } = open("stale-delete");
		const refuse = () => {
			throw new Error("refused");
		};

		expect(() => store.mutate(refuse)).toThrow("refused");
		expect(mentions(saved.at(-1), "Check the disk space")).toBe(1);
	});
});
