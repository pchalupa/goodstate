import { useQuery } from "@goodstate/react";
import { useState } from "react";

import { store } from "./store";

export function TodoList() {
	const todos = useQuery(store, (data) => data.todos);
	const [title, setTitle] = useState("");

	function add() {
		store.mutate((draft) => {
			draft.todos.push({ id: crypto.randomUUID(), title, done: false });
		});
		setTitle("");
	}

	function toggle(id: string) {
		store.mutate((draft) => {
			const row = draft.todos.find((todo) => todo.id === id);

			if (row) row.done = !row.done;
		});
	}

	return (
		<div>
			<input aria-label="New todo" value={title} onChange={(event) => setTitle(event.target.value)} />
			<button type="button" onClick={add}>
				Add
			</button>
			<ul>
				{todos.map((todo) => (
					<li key={todo.id}>
						<label>
							<input type="checkbox" checked={todo.done} onChange={() => toggle(todo.id)} />
							{todo.title}
						</label>
					</li>
				))}
			</ul>
		</div>
	);
}
