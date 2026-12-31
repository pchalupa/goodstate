import { store } from "./store";

store.onChange(() => console.log(store.query((state) => state.todos)));

store.mutate((draft) => {
	draft.todos.push({ id: crypto.randomUUID(), title: "Write the docs", done: false });
});
