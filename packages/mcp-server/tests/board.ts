import { array, enumeration, number, object, Schema, type Shape, string } from "@goodstate/schema";
import type { ArrayShape } from "@goodstate/schema/array-shape";
import { Store } from "@goodstate/store";

const passkeys = array(object({ credentialId: string(), algorithm: number() }));
const comments = array(object({ id: string(), body: string() }));
const labels = array(string());
const ticket = object({
	id: string(),
	title: string().describe("Short summary."),
	status: enumeration("todo", "done"),
	estimate: number(),
	labels,
	comments,
	owner: object({ name: string(), passkeys }),
}).entitle("ticket");
const tickets = array(ticket);
const board = new Schema({
	boards: array(object({ id: string(), name: string(), tickets })),
	language: enumeration("en", "cs"),
});

export const schema: Schema = board;

/** Rows have an `id`. */
export const ticketsShape: ArrayShape<Shape> = tickets;

export const labelsShape: ArrayShape<Shape> = labels;

/** Rows have no `id`. */
export const passkeysShape: ArrayShape<Shape> = passkeys;

export function createBoard(): Store {
	const store = new Store(board);

	store.mutate((draft) => {
		draft.boards.push(
			{
				id: "b1",
				name: "Roadmap",
				tickets: [
					{
						id: "t1",
						title: "First",
						status: "todo",
						estimate: 1,
						labels: ["bug", "ui"],
						comments: [{ id: "c1", body: "Hello" }],
						owner: {
							name: "Ann",
							passkeys: [
								{ credentialId: "k1", algorithm: -7 },
								{ credentialId: "k2", algorithm: -8 },
							],
						},
					},
					{
						id: "t2",
						title: "Second",
						status: "done",
						estimate: 3,
						labels: [],
						comments: [],
						owner: { name: "Bob", passkeys: [] },
					},
				],
			},
			{ id: "b2", name: "Backlog", tickets: [] },
		);
	});

	return store;
}

export function replicate(store: Store): Store {
	const replica = new Store(board);

	replica.merge(store.encode().data);

	return replica;
}

export function exchange(first: Store, second: Store): void {
	const fromFirst = first.encode().data;

	first.merge(second.encode().data);
	second.merge(fromFirst);
}
