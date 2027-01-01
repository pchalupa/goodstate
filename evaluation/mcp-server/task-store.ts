import type { McpServerStore } from "@goodstate/mcp-server";
import { Store } from "@goodstate/store";
import { schema } from "example-schema";

import type { Task } from "./tasks.ts";

/** Creates the store the agent works on, where another replica's edit arrives right before the agent's first patch. */
export function createTaskStore(task: Task, save: (state: unknown) => void): McpServerStore {
	const store = new Store(schema);
	const replica = new Store(schema);
	const saveState = () => save(store.query((state) => state));
	let { meanwhile } = task;

	store.mutate((draft) => {
		Object.assign(draft, task.board());
	});
	replica.merge(store.encode().data);
	store.onChange(saveState);
	saveState();

	return {
		schema,
		query: (selector) => store.query(selector),
		mutate: (recipe) => {
			if (meanwhile) {
				replica.mutate(meanwhile);
				meanwhile = undefined;
				store.merge(replica.encode().data);
			}

			store.mutate(recipe);
		},
	};
}
