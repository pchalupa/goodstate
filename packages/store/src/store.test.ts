import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";
import { EncodedEntityMalformedError } from "@goodstate/entities/errors/encoded-entity-malformed-error";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { ID } from "@goodstate/id";
import {
	array,
	boolean,
	enumeration,
	type Infer,
	number,
	object,
	type Readable,
	Schema,
	string,
	type UndeclaredLiteral,
} from "@goodstate/schema";
import { Time } from "@goodstate/time";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import { ProjectionCache } from "./projections/projection-cache";
import { createReconciler } from "./reconciliation/create-reconciler";
import { Store } from "./store";

const ticket = object({ title: string() });
const ticketsSchema = new Schema({ tickets: array(ticket), language: string() });

const assignedTicket = object({ title: string(), assignee: object({ name: string() }) });
const assignedSchema = new Schema({ tickets: array(assignedTicket), language: string() });

const setup = () => {
	const store = new Store(assignedSchema);

	store.mutate((draft) => {
		draft.tickets.push({ title: "First", assignee: { name: "Ann" } }, { title: "Second", assignee: { name: "Bob" } });
		draft.language = "en";
	});

	return store;
};

const decodeTickets = (store: Pick<Store, "encode">) => {
	const decoded = new Codec().decode(store.encode().data.tickets);

	RGA.assert(decoded);

	return decoded;
};

const positionsOf = (rga: RGA<Entity>) => Object.values(rga.encode().metadata.positions);

const tombstonesOf = (rga: RGA<Entity>) => rga.encode().metadata.tombstones;

const listen = (store: Pick<Store, "onChange">) => {
	const listener = vi.fn<(roots: readonly string[]) => void>();

	store.onChange(listener);

	return listener;
};

describe("Store", () => {
	afterEach(() => vi.restoreAllMocks());

	describe("schema", () => {
		it("rejects an object schema root", () => {
			// @ts-expect-error The root must be a `Schema`.
			expectTypeOf(Store).toBeConstructibleWith(object({ language: string() }));
		});

		it("initializes every declared shape without minting timestamps", () => {
			const now = vi.spyOn(Time, "now");
			const store = new Store(
				new Schema({
					count: number(),
					enabled: boolean(),
					status: enumeration("todo", "done"),
					settings: object({ theme: string() }),
					tags: array(string()),
				}),
			);

			expect(store.query((state) => state)).toStrictEqual({
				count: 0,
				enabled: false,
				status: "todo",
				settings: { theme: "" },
				tags: [],
			});
			expect(now).not.toHaveBeenCalled();
		});

		it("supports an empty schema", () => {
			const store = new Store(new Schema({}));
			const before = store.query((state) => state);

			store.mutate(() => {});
			expect(before).toStrictEqual({});
			expect(store.query((state) => state)).toBe(before);
		});

		it("exposes its schema and infers the readonly snapshot and mutable draft from it", () => {
			const schema = new Schema({
				language: string(),
				count: number(),
				enabled: boolean(),
				status: enumeration("todo", "done"),
				board: object({ tickets: array(object({ title: string(), tags: array(string()) })) }),
			});
			const store = new Store(schema);

			expect(store.schema).toBe(schema);
			expectTypeOf(store).toEqualTypeOf<Store<typeof schema>>();
			expectTypeOf(store.schema).toEqualTypeOf<typeof schema>();
			expectTypeOf(store.query((state) => state)).toEqualTypeOf<{
				readonly language: string;
				readonly count: number;
				readonly enabled: boolean;
				readonly status: "todo" | "done" | UndeclaredLiteral;
				readonly board: {
					readonly tickets: ReadonlyArray<{ readonly title: string; readonly tags: readonly string[] }>;
				};
			}>();
			expectTypeOf(store.query((state) => state.count)).toEqualTypeOf<number>();
			store.mutate((draft) => {
				expectTypeOf(draft).toEqualTypeOf<Infer<typeof schema>>();
				expectTypeOf<{ title: string }>().not.toExtend<Parameters<typeof draft.board.tickets.push>[0]>();
			});
		});

		it("lets a generic function create a store for the schema it gets", () => {
			const open = <StateSchema extends Schema>(
				schema: StateSchema & Readable<Infer<StateSchema>>,
			): Store<StateSchema> => new Store(schema);

			expectTypeOf(open(ticketsSchema)).toEqualTypeOf<Store<typeof ticketsSchema>>();
		});
	});

	describe("reads", () => {
		it("returns what the selector returns from the schema-shaped state", () => {
			const store = setup();

			expect(store.query((state) => state.language)).toBe("en");
			expect(store.query((state) => state)).toStrictEqual({
				language: "en",
				tickets: [
					{ title: "First", assignee: { name: "Ann" } },
					{ title: "Second", assignee: { name: "Bob" } },
				],
			});
			expect(store.query((state) => state)).toBe(store.query((state) => state));
		});

		it("protects cached snapshots passed to a mutable consumer", () => {
			const store = setup();
			const before = store.query((state) => state);
			const listener = listen(store);
			const rename = (assignee: { name: string }) => {
				assignee.name = "Changed";
			};

			expect(() => rename(before.tickets[0].assignee)).toThrow(TypeError);
			expect(store.query((state) => state)).toBe(before);
			expect(store.query((state) => state).tickets[0].assignee.name).toBe("Ann");
			expect(listener).not.toHaveBeenCalled();
		});

		it("rebuilds only the roots, items and fields that changed", () => {
			const store = setup();
			const before = store.query((state) => state);

			store.mutate((draft) => {
				draft.tickets[0].title = "Changed";
			});
			const after = store.query((state) => state);

			expect(after.tickets).not.toBe(before.tickets);
			expect(after.tickets[1]).toBe(before.tickets[1]);
			expect(after.tickets[0].assignee).toBe(before.tickets[0].assignee);
			expect(before.tickets[0].title).toBe("First");

			store.mutate((draft) => {
				draft.language = "cs";
			});

			expect(store.query((state) => state)).not.toBe(after);
			expect(store.query((state) => state).tickets).toBe(after.tickets);
		});

		it("stops dropping projections at the first container that has none", () => {
			const store = setup();
			const other = new Store(assignedSchema);

			other.merge(store.encode().data);
			other.mutate((draft) => {
				draft.tickets[0].assignee.name = "Cy";
			});

			const invalidate = vi.spyOn(ProjectionCache.prototype, "invalidate");

			store.merge(other.encode().data);

			expect(invalidate).toHaveBeenCalledOnce();
			expect(store.query((state) => state.tickets[0].assignee.name)).toBe("Cy");
		});
	});

	describe("mutations", () => {
		it("hands the recipe an independent copy of the current snapshot", () => {
			const store = setup();
			const before = store.query((state) => state);

			store.mutate((draft) => {
				expect(draft).toStrictEqual(before);
				expect(draft).not.toBe(before);
				expect(draft.tickets).not.toBe(before.tickets);
				expect(draft.tickets[0]).not.toBe(before.tickets[0]);
				expect(draft.tickets[0].assignee).not.toBe(before.tickets[0].assignee);
				draft.tickets[0].assignee.name = "Edited";
			});
			expect(before.tickets[0].assignee.name).toBe("Ann");
			expect(store.query((state) => state).tickets[0].assignee.name).toBe("Edited");
		});

		it("keeps the same stored row when a draft row is spliced to another position", () => {
			const store = setup();

			store.mutate((draft) => {
				draft.tickets.push({ title: "Third", assignee: { name: "Cy" } });
			});

			const before = decodeTickets(store);
			const movedKey = before.current[0]?.key;
			const listener = listen(store);

			store.mutate((draft) => {
				const [moved] = draft.tickets.splice(0, 1);

				if (!moved) return;

				moved.assignee.name = "Edited";
				draft.tickets.splice(1, 0, moved);
			});

			const after = decodeTickets(store);

			expect(store.query((state) => state).tickets.map((item) => item.title)).toStrictEqual([
				"Second",
				"First",
				"Third",
			]);
			expect(after.current[1]?.key).toBe(movedKey);
			expect(new Set(after.current.map((item) => item.key))).toStrictEqual(
				new Set(before.current.map((item) => item.key)),
			);
			expect(tombstonesOf(after)).toStrictEqual(tombstonesOf(before));
			expect(positionsOf(after)).toHaveLength(positionsOf(before).length + 1);
			expect(store.query((state) => state).tickets[1]?.assignee.name).toBe("Edited");
			expect(listener).toHaveBeenCalledOnce();
		});

		it("adds no position when the order is left unchanged", () => {
			const store = setup();
			const before = decodeTickets(store).encode().metadata;

			store.mutate((draft) => {
				draft.tickets.reverse();
				draft.tickets.reverse();
			});
			store.mutate((draft) => {
				draft.tickets = [...draft.tickets];
			});

			expect(decodeTickets(store).encode().metadata).toStrictEqual(before);
		});

		it("clears a string field", () => {
			const store = setup();

			store.mutate((draft) => {
				draft.language = "";
			});
			expect(store.query((state) => state).language).toBe("");
		});

		it("removes and appends items while retaining surviving entities", () => {
			const store = setup();
			const before = store.query((state) => state);

			store.mutate((draft) => {
				draft.tickets.shift();
				draft.tickets.push({ title: "Third", assignee: { name: "Cy" } });
			});
			expect(store.query((state) => state).tickets[0]).toBe(before.tickets[1]);
			expect(store.query((state) => state).tickets.map((item) => item.title)).toStrictEqual(["Second", "Third"]);
		});

		it("tells items apart by identity rather than by value", () => {
			const store = setup();
			const third = () => ({ title: "Third", assignee: { name: "Cy" } });

			store.mutate((draft) => {
				draft.tickets.push(draft.tickets[0], third(), third());
			});
			expect(store.query((state) => state).tickets).toHaveLength(4);
		});

		it("recognizes a surviving item from an older snapshot after its projection is rebuilt", () => {
			const store = setup();
			const saved = store.query((state) => state).tickets[1];

			store.mutate((draft) => {
				draft.tickets[1].title = "Changed";
			});
			expect(store.query((state) => state).tickets[1]).not.toBe(saved);
			const assignee = store.query((state) => state).tickets[1].assignee;

			store.mutate((draft) => {
				draft.tickets = [saved];
			});
			expect(store.query((state) => state).tickets[0].assignee).toBe(assignee);
			expect(store.query((state) => state).tickets).toStrictEqual([saved]);
		});

		it("gives a spread snapshot item a new identity", () => {
			const store = setup();
			const saved = store.query((state) => state).tickets[0];
			const assignee = saved.assignee;

			store.mutate((draft) => {
				draft.tickets = [{ ...saved, title: "Changed" }];
			});

			expect(store.query((state) => state).tickets[0].title).toBe("Changed");
			expect(store.query((state) => state).tickets[0].assignee).not.toBe(assignee);
		});

		it("treats a reinserted removed snapshot item as a new item", () => {
			const store = setup();
			const saved = store.query((state) => state).tickets[0];

			store.mutate((draft) => {
				draft.tickets.length = 0;
			});
			store.mutate((draft) => {
				draft.tickets.push(saved);
			});
			expect(store.query((state) => state).tickets).toStrictEqual([saved]);
		});

		it("does not apply or report any part of a thrown mutation", () => {
			const store = setup();
			const before = store.query((state) => state);
			const listener = listen(store);

			expect(() =>
				store.mutate((draft) => {
					draft.tickets.push({ title: "Valid", assignee: { name: "Cy" } });
					draft.language = "cs";
					throw new Error("stop");
				}),
			).toThrow("stop");
			expect(store.query((state) => state)).toBe(before);
			expect(listener).not.toHaveBeenCalled();
		});

		it("applies and reports edits made before a reconciliation failure", () => {
			const store = new Store(new Schema({ first: string(), items: array(object({ tags: array(string()) })) }));
			const listener = listen(store);
			const create = ID.create;

			let allocations = 0;

			vi.spyOn(ID, "create").mockImplementation(() => {
				if (++allocations === 2) throw new Error("id unavailable");

				return create();
			});
			expect(() =>
				store.mutate((draft) => {
					draft.first = "edited";
					draft.items.push({ tags: ["new"] });
				}),
			).toThrow("id unavailable");
			expect(store.query((state) => state).first).toBe("edited");
			expect(listener).toHaveBeenCalledOnce();
			expect(listener.mock.calls[0][0]).toContain("first");
		});

		it.each<{ name: string; recipe: (draft: Infer<typeof assignedSchema>) => void }>([
			{
				name: "an equal assignment",
				recipe: (draft) => {
					draft.language = "en";
				},
			},
			{
				name: "a filter that removes nothing",
				recipe: (draft) => {
					draft.tickets = draft.tickets.filter((item) => item.title !== "Missing");
				},
			},
			{
				name: "a wrong-typed collection",
				recipe: (draft) => {
					Reflect.set(draft, "tickets", "oops");
				},
			},
			{
				name: "a property the schema doesn't declare",
				recipe: (draft) => {
					Reflect.set(draft.tickets[0], "extra", true);
				},
			},
			{
				name: "a scalar of another type",
				recipe: (draft) => {
					Reflect.set(draft.tickets[0], "title", 1);
				},
			},
			{
				name: "a missing value, which JSON would drop",
				recipe: (draft) => {
					Reflect.set(draft, "language", undefined);
				},
			},
		])("ignores $name", ({ recipe }) => {
			const store = setup();
			const before = store.query((state) => state);
			const listener = listen(store);

			store.mutate(recipe);
			expect(store.query((state) => state)).toBe(before);
			expect(listener).not.toHaveBeenCalled();
		});
	});

	describe("draft edits", () => {
		const item = (title = "First") => ({ title, assignee: { name: "Ann", key: "data" }, tags: ["one"] });

		const setupItems = (...titles: string[]) => {
			const store = new Store(
				new Schema({
					language: string(),
					tickets: array(
						object({ title: string(), assignee: object({ name: string(), key: string() }), tags: array(string()) }),
					),
				}),
			);

			store.mutate((draft) => {
				draft.tickets.push(...(titles.length ? titles : ["First", "Second"]).map((title) => item(title)));
			});

			return store;
		};

		it("edits new items and replaced nested objects within one recipe", () => {
			const store = setupItems();

			store.mutate((draft) => {
				draft.tickets.push(item("Third"));
				draft.tickets[2].tags.push("two");
				draft.tickets[0].assignee = { name: "Bob", key: "new" };
				draft.tickets[0].assignee.name = "Cy";
			});
			expect(store.query((state) => state).tickets[2]).toStrictEqual({ ...item("Third"), tags: ["one", "two"] });
			expect(store.query((state) => state).tickets[0].assignee).toStrictEqual({ name: "Cy", key: "new" });
		});

		it("keeps snapshots and notifications unchanged when edits cancel out", () => {
			const store = setupItems();
			const before = store.query((state) => state);
			const listener = listen(store);

			store.mutate((draft) => {
				draft.tickets[0].title = "Temporary";
				draft.tickets[0].title = "First";
				draft.tickets[0].tags.push("temporary");
				draft.tickets[0].tags.pop();
			});
			expect(store.query((state) => state)).toBe(before);
			expect(listener).not.toHaveBeenCalled();
		});

		it("detaches retained drafts and inserted caller-owned values", () => {
			const store = setupItems();
			const added = item("Third");

			let retained: string[] = [];

			store.mutate((draft) => {
				draft.tickets.push(added);
				retained = draft.tickets[0].tags;
				retained.push("two");
			});
			retained.push("late");
			added.tags.push("late");
			expect(store.query((state) => state).tickets[0].tags).toStrictEqual(["one", "two"]);
			expect(store.query((state) => state).tickets[2].tags).toStrictEqual(["one"]);
		});

		it("gives an equal-valued fresh reposition a new identity", () => {
			const store = setupItems("First");
			const before = store.query((state) => state);
			const listener = listen(store);

			store.mutate((draft) => {
				draft.tickets[0] = item();
			});
			expect(store.query((state) => state)).toStrictEqual(before);
			expect(listener).toHaveBeenCalledOnce();
		});

		it("reads a computed field once while preserving item identity", () => {
			const store = setupItems();
			const before = store.query((state) => state);

			let reads = 0;

			store.mutate((draft) => {
				Object.defineProperty(draft.tickets[0], "title", {
					enumerable: true,
					get: () => (++reads === 1 ? "Computed" : 42),
				});
			});
			expect(store.query((state) => state).tickets[0].title).toBe("Computed");
			expect(store.query((state) => state).tickets[0].tags).toBe(before.tickets[0].tags);
			expect(reads).toBe(1);
		});
	});

	describe("lazy mutations", () => {
		type Ticket = Infer<typeof assignedSchema>["tickets"][number];

		it("writes back a draft item kept from an earlier mutation", () => {
			const store = setup();

			let kept: Ticket | undefined;

			store.mutate((draft) => {
				kept = draft.tickets[0];
				expect(kept.title).toBe("First");
			});
			store.mutate((draft) => {
				draft.tickets[0].title = "Changed";
			});
			store.mutate((draft) => {
				if (kept) draft.tickets = [kept];
			});

			expect(store.query((state) => state).tickets.map(({ title }) => title)).toStrictEqual(["First"]);
		});

		it("reconciles only the item found and edited by scanning the collection", () => {
			const store = setup();
			const before = store.query((state) => state);
			const lookups = vi.spyOn(RGA.prototype, "get");

			store.mutate((draft) => {
				const found = draft.tickets.find((item) => item.title === "Second");

				if (found) found.assignee.name = "Cy";
			});

			expect(lookups).not.toHaveBeenCalled();
			expect(store.query((state) => state).tickets.map(({ assignee }) => assignee.name)).toStrictEqual(["Ann", "Cy"]);
			expect(store.query((state) => state).tickets[0]).toBe(before.tickets[0]);
		});
	});

	describe("nested collections", () => {
		const setupBoards = () => {
			const store = new Store(
				new Schema({ boards: array(object({ comments: array(object({ key: string(), text: string() })) })) }),
			);

			store.mutate((draft) => {
				draft.boards.push({ comments: [{ key: "public", text: "Hello" }] }, { comments: [] });
			});

			return store;
		};

		it("edits scalar and object collections under an object entry", () => {
			const store = new Store(
				new Schema({
					board: object({
						title: string(),
						tickets: array(
							object({ title: string(), tags: array(string()), comments: array(object({ text: string() })) }),
						),
					}),
				}),
			);

			store.mutate((draft) => {
				draft.board.tickets.push({ title: "First", tags: ["red"], comments: [{ text: "Hello" }] });
			});
			store.mutate((draft) => {
				draft.board.title = "Sprint";
				draft.board.tickets[0].tags.unshift("green");
				draft.board.tickets[0].comments[0].text = "Changed";
				draft.board.tickets[0].comments.push({ text: "Added" });
			});
			expect(store.query((state) => state).board).toStrictEqual({
				title: "Sprint",
				tickets: [{ title: "First", tags: ["green", "red"], comments: [{ text: "Changed" }, { text: "Added" }] }],
			});
		});

		it("treats fields named key as ordinary fields", () => {
			const store = setupBoards();

			store.mutate((draft) => {
				draft.boards[0].comments[0].key = "edited";
			});
			expectTypeOf(store.query((state) => state).boards[0].comments).toEqualTypeOf<
				ReadonlyArray<{ readonly key: string; readonly text: string }>
			>();
			expect(store.query((state) => state).boards[0].comments[0]).toStrictEqual({ key: "edited", text: "Hello" });
		});

		it("moves an item between same-named collections", () => {
			const store = setupBoards();

			store.mutate((draft) => {
				const comment = draft.boards[0].comments.pop();

				if (comment) draft.boards[1].comments.push(comment);
			});
			expect(store.query((state) => state).boards.map((board) => board.comments)).toStrictEqual([
				[],
				[{ key: "public", text: "Hello" }],
			]);
		});

		it("reads each collection once for a nested one-field mutation", () => {
			const store = setupBoards();
			const lists = vi.spyOn(RGA.prototype, "current", "get");

			store.mutate((draft) => {
				draft.boards[0].comments[0].text = "Changed";
			});

			expect(lists).toHaveBeenCalledTimes(2);
			expect(store.query((state) => state).boards[0].comments[0].text).toBe("Changed");
		});
	});

	describe("moves within a recipe", () => {
		const item = object({ title: string() });
		const person = object({ name: string() });
		const titles = (items: ReadonlyArray<{ readonly title: string }>) => items.map(({ title }) => title);

		it("swaps two collections", () => {
			const store = new Store(new Schema({ a: array(item), b: array(item) }));

			store.mutate((draft) => {
				draft.a.push({ title: "A" });
				draft.b.push({ title: "B" });
			});
			store.mutate((draft) => {
				const a = draft.a;

				draft.a = draft.b;
				draft.b = a;
			});

			expect(titles(store.query((state) => state).a)).toStrictEqual(["B"]);
			expect(titles(store.query((state) => state).b)).toStrictEqual(["A"]);
		});

		it("reports a later edit of a moved row under the list it moved to", () => {
			const store = new Store(new Schema({ todo: array(item), done: array(item) }));

			store.mutate((draft) => {
				draft.todo.push({ title: "First" });
			});
			store.mutate((draft) => {
				draft.done.push(...draft.todo.splice(0, 1));
			});
			expect(titles(store.query((state) => state).done)).toStrictEqual(["First"]);

			const listener = listen(store);

			store.mutate((draft) => {
				draft.done[0].title = "Edited";
			});

			expect(listener).toHaveBeenCalledExactlyOnceWith(["done"]);
			expect(titles(store.query((state) => state).done)).toStrictEqual(["Edited"]);
		});

		it("swaps two objects with fields, nested objects and collections the recipe never read", () => {
			const part = object({ name: string(), child: person, items: array(item) });
			const store = new Store(new Schema({ x: part, y: part }));

			store.mutate((draft) => {
				draft.x = { name: "X", child: { name: "X child" }, items: [{ title: "X1" }, { title: "X2" }] };
				draft.y = { name: "Y", child: { name: "Y child" }, items: [{ title: "Y1" }] };
			});
			store.mutate((draft) => {
				const x = draft.x;

				draft.x = draft.y;
				draft.y = x;
			});

			expect(store.query((state) => state)).toStrictEqual({
				x: { name: "Y", child: { name: "Y child" }, items: [{ title: "Y1" }] },
				y: { name: "X", child: { name: "X child" }, items: [{ title: "X1" }, { title: "X2" }] },
			});
		});

		it.each<{ name: string; hold: (rows: Array<{ title: string }>) => Array<{ title: string }> }>([
			{ name: "a list", hold: (rows) => rows },
			{ name: "a row", hold: ([row]) => [row] },
		])(
			"moves $name with its current values when the row it leaves behind takes those of an older snapshot",
			({ hold }) => {
				const store = new Store(new Schema({ rows: array(item), archive: array(item) }));

				store.mutate((draft) => {
					draft.rows.push({ title: "Old" });
				});
				const [old] = store.query((state) => state.rows);

				store.mutate((draft) => {
					draft.rows[0].title = "New";
				});
				store.mutate((draft) => {
					const held = hold(draft.rows);

					draft.rows = [old];
					draft.archive = held;
				});

				expect(titles(store.query((state) => state.rows))).toStrictEqual(["Old"]);
				expect(titles(store.query((state) => state.archive))).toStrictEqual(["New"]);
			},
		);

		it("keeps an inner mutation's write to a field the outer recipe only read", () => {
			const store = setup();

			store.mutate((outer) => {
				expect(outer.language).toBe("en");
				store.mutate((inner) => {
					inner.language = "cs";
				});
			});

			expect(store.query((state) => state).language).toBe("cs");
		});

		it("keeps a field it read before an inner mutation", () => {
			const store = new Store(new Schema({ title: string(), note: string() }));

			store.mutate((draft) => {
				draft.title = "A";
				draft.note = "a";
			});
			store.mutate((outer) => {
				expect(outer.title).toBe("A");
				store.mutate((inner) => {
					inner.title = "Inner";
				});
				expect(outer.title).toBe("A");
				outer.note = "Outer";
			});

			expect(store.query((state) => state)).toStrictEqual({ title: "A", note: "Outer" });
		});

		it("keeps an inner change to a field the outer draft never read", () => {
			const store = new Store(new Schema({ title: string(), note: string() }));

			store.mutate((draft) => {
				draft.title = "A";
				draft.note = "a";
			});
			store.mutate((outer) => {
				expect(outer.title).toBe("A");
				store.mutate((inner) => {
					inner.note = "Inner";
				});
				outer.title = "Outer";
			});

			expect(store.query((state) => state)).toStrictEqual({ title: "Outer", note: "Inner" });
		});

		it.each<{ name: string; recipe: (outer: Infer<typeof assignedSchema>, change: () => void) => void }>([
			{
				name: "read a list",
				recipe: (outer, change) => {
					const [first] = outer.tickets;

					change();
					first.title = "Outer";
				},
			},
			{
				name: "wrote another field",
				recipe: (outer, change) => {
					outer.tickets = [];
					change();
				},
			},
		])("keeps an inner change to a field the outer draft never read, even after it $name", ({ recipe }) => {
			const store = setup();

			store.mutate((outer) =>
				recipe(outer, () =>
					store.mutate((inner) => {
						inner.language = "cs";
					}),
				),
			);

			expect(store.query((state) => state.language)).toBe("cs");
		});

		it("keeps showing the rows it first read after an inner mutation removes one", () => {
			const store = setup();

			store.mutate((outer) => {
				expect(outer.tickets[0].title).toBe("First");
				store.mutate((inner) => {
					inner.tickets.shift();
				});
				expect(outer.tickets.map(({ title }) => title)).toStrictEqual(["First", "Second"]);
			});
		});

		it("keeps the outer copy of an item an inner mutation removed after the outer recipe filled its collection", () => {
			const store = setup();

			store.mutate((outer) => {
				outer.tickets.push({ title: "Third", assignee: { name: "Cid" } });
				store.mutate((inner) => {
					inner.tickets.splice(0, 1);
				});
			});

			expect(store.query((state) => state).tickets).toStrictEqual([
				{ title: "First", assignee: { name: "Ann" } },
				{ title: "Second", assignee: { name: "Bob" } },
				{ title: "Third", assignee: { name: "Cid" } },
			]);
		});
	});

	describe("notifications", () => {
		it("names every changed root in one call", () => {
			const store = new Store(ticketsSchema);
			const listener = listen(store);

			store.mutate((draft) => {
				draft.language = "cs";
				draft.tickets.push({ title: "A" });
			});

			expect(listener).toHaveBeenCalledExactlyOnceWith(["tickets", "language"]);
		});

		it("encodes nothing for a listener that doesn't ask", () => {
			const store = new Store(ticketsSchema);
			const encode = vi.spyOn(LWWRegister.prototype, "encode");
			const listener = listen(store);

			store.mutate((draft) => {
				draft.language = "cs";
			});

			expect(listener).toHaveBeenCalledOnce();
			expect(encode).not.toHaveBeenCalled();
		});

		it("publishes one final snapshot per mutation and ignores returned values", () => {
			const store = setup();
			const observed: unknown[] = [];

			store.onChange(() => {
				observed.push(store.query((state) => state));
			});
			store.mutate((draft) => {
				draft.language = "cs";
				draft.tickets[0].title = "Changed";

				return { language: "ignored", tickets: [] };
			});
			expect(observed).toStrictEqual([store.query((state) => state)]);
			expect(store.query((state) => state).language).toBe("cs");
			expect(store.query((state) => state).tickets[0].title).toBe("Changed");
		});

		it("delivers mutations made by a listener as a separate notification", () => {
			const store = setup();
			const observed: string[][] = [];

			store.onChange((roots) => {
				observed.push([...roots]);

				if (roots.includes("language")) {
					store.mutate((draft) => {
						draft.tickets.shift();
					});
				}
			});
			store.mutate((draft) => {
				draft.language = "cs";
			});
			expect(observed).toStrictEqual([["language"], ["tickets"]]);
		});

		it("notifies again when a recipe edits a row that a mutation inside it removes", () => {
			const store = setup();
			const observed: string[][] = [];

			store.onChange((roots) => {
				observed.push([...roots]);
			});
			store.mutate((draft) => {
				draft.tickets[0].title = "Edited";

				store.mutate((inner) => {
					inner.tickets.shift();
				});
			});

			expect(observed).toStrictEqual([["tickets"], ["tickets"]]);
			expect(store.query((state) => state.tickets)).toStrictEqual([{ title: "Second", assignee: { name: "Bob" } }]);
		});

		it("stops notifying a listener that unsubscribes", () => {
			const store = new Store(ticketsSchema);
			const listener = vi.fn();
			const unsubscribe = store.onChange(listener);

			store.mutate((draft) => {
				draft.language = "cs";
			});
			unsubscribe();
			store.mutate((draft) => {
				draft.language = "de";
			});

			expect(listener).toHaveBeenCalledOnce();
		});

		it("applies the change and runs every listener when one throws, then rethrows", () => {
			const store = new Store(ticketsSchema);

			store.onChange(() => {
				throw new Error("listener failed");
			});

			const listener = listen(store);

			expect(() =>
				store.mutate((draft) => {
					draft.language = "cs";
				}),
			).toThrow("listener failed");
			expect(listener).toHaveBeenCalledOnce();
			expect(store.query((state) => state).language).toBe("cs");
		});
	});

	describe("merges", () => {
		it("converges when two stores reorder the same list differently", () => {
			const left = new Store(ticketsSchema);
			const right = new Store(ticketsSchema);

			left.mutate((draft) => {
				draft.tickets.push({ title: "A" }, { title: "B" }, { title: "C" }, { title: "D" });
			});
			right.merge({ tickets: left.encode().data.tickets });
			left.mutate((draft) => {
				const [moved] = draft.tickets.splice(0, 1);

				if (moved) draft.tickets.push(moved);
			});
			right.mutate((draft) => {
				const [moved] = draft.tickets.splice(3, 1);

				if (moved) draft.tickets.unshift(moved);
			});

			const leftData = left.encode().data.tickets;
			const rightData = right.encode().data.tickets;

			left.merge({ tickets: rightData });
			right.merge({ tickets: leftData });

			expect(left.query((state) => state).tickets.map((item) => item.title)).toStrictEqual(["D", "B", "C", "A"]);
			expect(right.query((state) => state).tickets.map((item) => item.title)).toStrictEqual(["D", "B", "C", "A"]);
		});

		it("merges a batch of fields in one change and notifies once", () => {
			const remote = setup();
			const store = new Store(assignedSchema);
			const listener = listen(store);

			remote.mutate((draft) => {
				draft.language = "cs";
			});
			store.merge(remote.encode().data);

			expect(store.query((state) => state)).toStrictEqual(remote.query((state) => state));
			expect(listener).toHaveBeenCalledExactlyOnceWith(["tickets", "language"]);
		});

		it("merges nothing from a batch with an entry that can't be decoded", () => {
			const store = new Store(ticketsSchema);
			const before = store.query((state) => state);
			const listener = listen(store);

			expect(() =>
				store.merge({ language: new LWWRegister("cs", "language", Time.now()).encode(), tickets: { nope: true } }),
			).toThrow(EncodedEntityMalformedError);
			expect(store.query((state) => state)).toBe(before);
			expect(listener).not.toHaveBeenCalled();
		});

		it("ignores an unknown field even when its entry can't be decoded", () => {
			const store = new Store(ticketsSchema);

			store.merge({ missing: { nope: true }, language: new LWWRegister("cs", "language", Time.now()).encode() });

			expect(store.query((state) => state).language).toBe("cs");
		});

		it("ignores a merge into an inherited name or of an entry with another key", () => {
			const store = new Store(ticketsSchema);
			const before = store.query((state) => state);
			const listener = listen(store);

			store.merge({ constructor: new LWWRegister("x", "constructor", Time.now()).encode() });
			store.merge({ language: new LWWRegister("cs", "other", Time.now()).encode() });

			expect(listener).not.toHaveBeenCalled();
			expect(store.query((state) => state)).toBe(before);
		});

		it("keeps newer local values", () => {
			const store = new Store(ticketsSchema);
			const older = Time.now();

			store.mutate((draft) => {
				draft.language = "cs";
			});
			const listener = listen(store);

			store.merge({ language: new LWWRegister("de", "language", older).encode() });
			expect(store.query((state) => state).language).toBe("cs");
			expect(listener).not.toHaveBeenCalled();
		});

		it("keeps a removed item removed when a stale copy merges", () => {
			const store = setup();
			const stale = store.encode().data.tickets;

			store.mutate((draft) => {
				draft.tickets = draft.tickets.filter((item) => item.title !== "First");
			});
			store.merge({ tickets: stale });

			expect(store.query((state) => state).tickets.map((item) => item.title)).toStrictEqual(["Second"]);
		});

		it("removes an item that a remote replica removed", () => {
			const remote = setup();
			const store = new Store(assignedSchema);

			store.merge({ tickets: remote.encode().data.tickets });
			remote.mutate((draft) => {
				draft.tickets = draft.tickets.filter((item) => item.title !== "First");
			});
			store.merge({ tickets: remote.encode().data.tickets });

			expect(store.query((state) => state).tickets.map((item) => item.title)).toStrictEqual(["Second"]);
		});

		describe("merging data saved by another schema", () => {
			const comment = object({ body: string(), author: string(), reactions: array(string()) });
			const current = new Schema({ tickets: array(object({ title: string(), comments: array(comment) })) });

			it("fills fields missing from a nested item without minting timestamps or reporting it twice", () => {
				const older = new Store(
					new Schema({ tickets: array(object({ title: string(), comments: array(object({ body: string() })) })) }),
				);
				const store = new Store(current);
				const listener = listen(store);

				older.mutate((draft) => {
					draft.tickets.push({ title: "Old", comments: [{ body: "Hi" }] });
				});
				const now = vi.spyOn(Time, "now");

				store.merge({ tickets: older.encode().data.tickets });
				store.merge({ tickets: older.encode().data.tickets });

				expect(store.query((state) => state).tickets).toStrictEqual([
					{ title: "Old", comments: [{ body: "Hi", author: "", reactions: [] }] },
				]);
				expect(now).not.toHaveBeenCalled();
				expect(listener).toHaveBeenCalledOnce();
			});

			it("hides fields the schema does not declare on a new item", () => {
				const newer = new Store(
					new Schema({ tickets: array(object({ title: string(), comments: array(comment), priority: number() })) }),
				);
				const store = new Store(current);

				newer.mutate((draft) => {
					draft.tickets.push({ title: "New", comments: [], priority: 2 });
				});
				store.merge({ tickets: newer.encode().data.tickets });

				expect(store.query((state) => state).tickets).toStrictEqual([{ title: "New", comments: [] }]);
				expect(JSON.stringify(store.encode().data.tickets)).toContain('"priority":{');
			});

			it("reads a scalar of another type as the default, and keeps it stored until a recipe writes another value", () => {
				const other = new Store(new Schema({ ticket: object({ title: string(), estimate: string() }) }));
				const store = new Store(new Schema({ ticket: object({ title: string(), estimate: number() }) }));

				other.mutate((draft) => {
					draft.ticket.estimate = "5";
				});
				store.merge(other.encode().data);
				store.mutate((draft) => {
					draft.ticket.title = `Estimate ${draft.ticket.estimate}`;
				});
				other.merge(store.encode().data);

				expect(store.query((state) => state.ticket)).toStrictEqual({ title: "Estimate 0", estimate: 0 });
				expect(other.query((state) => state.ticket)).toStrictEqual({ title: "Estimate 0", estimate: "5" });

				store.mutate((draft) => {
					draft.ticket.estimate += 1;
				});

				expect(store.query((state) => state.ticket.estimate)).toBe(1);
			});

			it("keeps a literal that only a newer schema declares, also in a copy of its row", () => {
				const newer = new Store(new Schema({ rows: array(object({ status: enumeration("todo", "done", "review") })) }));
				const store = new Store(new Schema({ rows: array(object({ status: enumeration("todo", "done") })) }));

				newer.mutate((draft) => {
					draft.rows.push({ status: "review" });
				});
				store.merge(newer.encode().data);
				store.mutate((draft) => {
					draft.rows.push({ ...draft.rows[0] });
				});
				newer.merge(store.encode().data);

				expect(store.query((state) => state.rows)).toStrictEqual([{ status: "review" }, { status: "review" }]);
				expect(newer.query((state) => state.rows)).toStrictEqual([{ status: "review" }, { status: "review" }]);
			});
		});

		describe("merging an entry of another kind", () => {
			const setupLocalItem = () => {
				const store = new Store(assignedSchema);
				const item = createReconciler(assignedTicket).create({ title: "Local", assignee: { name: "Ann" } }, "t1");

				store.merge({ tickets: new RGA([item], "tickets").encode() });

				return store;
			};

			it.each([
				{ name: "language", entity: new GMap({}, "language") },
				{ name: "tickets", entity: new LWWRegister("oops", "tickets", Time.now()) },
			])("ignores a root entry $name of another kind", ({ name, entity }) => {
				const store = setup();
				const before = store.query((state) => state);
				const listener = listen(store);

				expect(() => store.merge({ [name]: entity.encode() })).not.toThrow();
				expect(store.query((state) => state)).toBe(before);
				expect(listener).not.toHaveBeenCalled();
			});

			it("skips list items of another kind without removing them, then takes their removal", () => {
				const other = new Store(new Schema({ tickets: array(string()) }));
				const store = new Store(assignedSchema);

				other.mutate((draft) => {
					draft.tickets.push("legacy");
				});
				store.merge({ tickets: other.encode().data.tickets });
				other.merge({ tickets: store.encode().data.tickets });

				expect(store.query((state) => state).tickets).toStrictEqual([]);
				expect(other.query((state) => state).tickets).toStrictEqual(["legacy"]);

				const listener = listen(store);

				other.mutate((draft) => {
					draft.tickets.pop();
				});
				store.merge({ tickets: other.encode().data.tickets });

				expect(tombstonesOf(decodeTickets(store))).toHaveLength(1);
				expect(listener).toHaveBeenCalledOnce();
			});

			it("merges the other fields of an item whose field changed kind", () => {
				const store = setupLocalItem();
				const listener = listen(store);
				const remote = new GMap(
					{
						title: new LWWRegister("Renamed", "title", Time.now()),
						assignee: new LWWRegister("Cy", "assignee", Time.now()),
					},
					"t1",
				);

				store.merge({ tickets: new RGA([remote], "tickets").encode() });

				expect(store.query((state) => state).tickets).toStrictEqual([{ title: "Renamed", assignee: { name: "Ann" } }]);
				expect(listener).toHaveBeenCalledOnce();
			});
		});
	});

	describe("encoding", () => {
		it.each([
			{ roots: ["language"], encoded: ["language"] },
			{ roots: ["language", "tickets"], encoded: ["language", "tickets"] },
			{ roots: ["language", "missing"], encoded: ["language"] },
			{ roots: [], encoded: [] },
		])("encodes only the roots it's asked for: $roots", ({ roots, encoded }) => {
			expect(Object.keys(setup().encode(roots).data)).toStrictEqual(encoded);
		});

		it("carries the changed roots a listener is told about to another replica", () => {
			const store = setup();
			const replica = new Store(assignedSchema);

			store.onChange((roots) => replica.merge(store.encode(roots).data));
			store.mutate((draft) => {
				draft.tickets[1].assignee.name = "Cid";
			});

			expect(replica.query((state) => state)).toStrictEqual({
				language: "",
				tickets: [
					{ title: "First", assignee: { name: "Ann" } },
					{ title: "Second", assignee: { name: "Cid" } },
				],
			});
		});

		it("encodes every top-level field", () => {
			const store = new Store(assignedSchema);

			store.mutate((draft) => {
				draft.language = "cs";
			});

			const { key, data, metadata } = store.encode();

			expect(key).toBe("state");
			expect(metadata).toStrictEqual({ kind: "GMap" });
			expect(Object.keys(data)).toStrictEqual(["tickets", "language"]);
			expect(data.language).toMatchObject({ key: "language", data: "cs", metadata: { kind: "LWWRegister" } });
		});
	});

	it("keeps a primitive read when another field of its object is written", () => {
		const store = new Store(new Schema({ items: array(object({ title: string(), done: boolean() })) }));

		store.mutate((state) => {
			state.items = [{ title: "A", done: false }];
		});
		store.mutate((state) => {
			const [first] = state.items;

			if (first?.title === "A") first.done = true;
		});

		expect(store.query((state) => state.items)).toStrictEqual([{ title: "A", done: true }]);
	});
});

describe("two schema versions", () => {
	const v1 = new Schema({ tickets: array(object({ title: string() })), settings: object({ language: string() }) });
	const v2 = new Schema({
		tickets: array(object({ title: string(), done: boolean() })),
		settings: object({ language: string(), theme: string() }),
	});

	it("keeps a newer version's field through an older replica", () => {
		const newer = new Store(v2);
		const older = new Store(v1);
		let hasTheme = true;
		let keys: string[] = [];

		newer.mutate((draft) => {
			draft.settings.theme = "dark";
		});
		older.merge(newer.encode().data);
		older.mutate((draft) => {
			hasTheme = "theme" in draft.settings;
			keys = Object.keys(draft.settings);
			draft.settings.language = "cs";
		});
		newer.merge(older.encode().data);

		expect(hasTheme).toBe(false);
		expect(keys).toStrictEqual(["language"]);
		expect(newer.query((state) => state.settings)).toStrictEqual({ language: "cs", theme: "dark" });
		expect(older.query((state) => state.settings)).toStrictEqual({ language: "cs" });
		expect(JSON.stringify(older.encode().data.settings)).toContain("dark");
	});

	it("loses a newer version's field on a list row the older replica replaces with a copy", () => {
		const newer = new Store(v2);
		const older = new Store(v1);

		newer.mutate((draft) => {
			draft.tickets.push({ title: "A", done: true });
		});
		older.merge(newer.encode().data);
		older.mutate((draft) => {
			draft.tickets = draft.tickets.map((row) => ({ ...row, title: "B" }));
		});
		newer.merge(older.encode().data);

		expect(newer.query((state) => state.tickets[0]?.done)).toBe(false);
	});
});
