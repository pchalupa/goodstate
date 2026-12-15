import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";
import { EncodedEntityMalformedError } from "@goodstate/entities/errors/encoded-entity-malformed-error";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";
import { ID } from "@goodstate/id";
import { array, boolean, type InferStateType, number, object, Schema, string } from "@goodstate/schema";
import { Time } from "@goodstate/time";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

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
	const listener = vi.fn<(changes: Readonly<Record<string, Encoded>>) => void>();

	store.onChange(listener);

	return listener;
};

describe("Store", () => {
	afterEach(() => vi.restoreAllMocks());

	describe("schema", () => {
		it("accepts a Schema root", () => {
			const store = new Store(new Schema({ language: string() }));

			store.mutate((draft) => {
				draft.language = "cs";
			});

			expect(store.query((state) => state.language)).toBe("cs");
		});

		it("rejects an object schema root", () => {
			// @ts-expect-error The root must be a `Schema`.
			expectTypeOf(Store).toBeConstructibleWith(object({ language: string() }));
		});

		it("creates an inferred store from a schema", () => {
			const store = new Store(ticketsSchema);

			expectTypeOf(store).toEqualTypeOf<Store<typeof ticketsSchema>>();
			expect(store.schema).toBe(ticketsSchema);
			expectTypeOf(store.schema).toEqualTypeOf<typeof ticketsSchema>();
			expect(store.query((state) => state)).toStrictEqual({ tickets: [], language: "" });
		});

		it("initializes every declared shape without minting timestamps", () => {
			const now = vi.spyOn(Time, "now");
			const store = new Store(
				new Schema({
					count: number(),
					enabled: boolean(),
					settings: object({ theme: string() }),
					tags: array(string()),
				}),
			);

			expect(store.query((state) => state)).toStrictEqual({
				count: 0,
				enabled: false,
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

		it("infers the readonly snapshot and mutable draft from the schema", () => {
			const schema = new Schema({
				language: string(),
				count: number(),
				enabled: boolean(),
				board: object({ tickets: array(object({ title: string(), tags: array(string()) })) }),
			});
			const store = new Store(schema);

			expectTypeOf(store.query((state) => state)).toEqualTypeOf<{
				readonly language: string;
				readonly count: number;
				readonly enabled: boolean;
				readonly board: {
					readonly tickets: ReadonlyArray<{ readonly title: string; readonly tags: readonly string[] }>;
				};
			}>();
			expectTypeOf(store.query((state) => state.count)).toEqualTypeOf<number>();
			store.mutate((draft) => {
				expectTypeOf(draft).toEqualTypeOf<InferStateType<typeof schema>>();
				expectTypeOf<{ title: string }>().not.toExtend<Parameters<typeof draft.board.tickets.push>[0]>();
			});
		});
	});

	describe("reads", () => {
		it("returns what the selector returns from the current state", () => {
			const store = setup();

			expect(store.query((state) => state.language)).toBe("en");
			expect(store.query((state) => state.tickets.map(({ title }) => title))).toStrictEqual(["First", "Second"]);
			expect(store.query((state) => state)).toBe(store.query((state) => state));
		});

		it("reads the store as schema-shaped data", () => {
			expect(setup().query((state) => state)).toStrictEqual({
				language: "en",
				tickets: [
					{ title: "First", assignee: { name: "Ann" } },
					{ title: "Second", assignee: { name: "Bob" } },
				],
			});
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
			store.mutate((draft) => {
				draft.language = "cs";
			});
			expect(store.query((state) => state).tickets).toBe(before.tickets);
			expect(store.query((state) => state).tickets[0].assignee.name).toBe("Ann");
			expect(listener).toHaveBeenCalledOnce();
		});

		it("reuses unchanged projections without reading their entities again", () => {
			const store = setup();
			const reads = vi.spyOn(RGA.prototype, "current", "get");
			const before = store.query((state) => state);

			expect(store.query((state) => state)).toBe(before);
			expect(reads).toHaveBeenCalledOnce();
			store.mutate((draft) => {
				draft.language = "cs";
			});
			store.mutate(() => {});
			reads.mockClear();
			expect(store.query((state) => state)).not.toBe(before);
			expect(store.query((state) => state).tickets).toBe(before.tickets);
			expect(reads).not.toHaveBeenCalled();
		});

		it("rebuilds only the items and fields that changed", () => {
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
		});

		it("preserves an object entry's snapshot when another entry changes", () => {
			const store = new Store(new Schema({ settings: object({ theme: string() }), tickets: array(assignedTicket) }));
			const before = store.query((state) => state).settings;

			store.mutate((draft) => {
				draft.tickets.push({ title: "First", assignee: { name: "Ann" } });
			});
			expect(store.query((state) => state).settings).toBe(before);
		});
	});

	describe("mutations", () => {
		it("hands the recipe an independent copy of the current snapshot", () => {
			const store = setup();
			const before = store.query((state) => state);

			let retained: unknown[] = [];

			store.mutate((draft) => {
				expect(draft).toStrictEqual(before);
				expect(draft).not.toBe(before);
				expect(draft.tickets).not.toBe(before.tickets);
				expect(draft.tickets[0]).not.toBe(before.tickets[0]);
				expect(draft.tickets[0].assignee).not.toBe(before.tickets[0].assignee);
				draft.tickets[0].assignee.name = "Edited";
				retained = draft.tickets;
			});
			retained.length = 0;
			expect(before.tickets[0].assignee.name).toBe("Ann");
			expect(store.query((state) => state).tickets).toHaveLength(2);
			expect(store.query((state) => state).tickets[0].assignee.name).toBe("Edited");
		});

		it("applies a reversed draft array as a new order and notifies once", () => {
			const store = setup();
			const listener = listen(store);

			store.mutate((draft) => {
				draft.tickets.reverse();
			});

			expect(store.query((state) => state).tickets.map((item) => item.title)).toStrictEqual(["Second", "First"]);
			expect(listener).toHaveBeenCalledOnce();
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
			expect(after.current.map((item) => item.key)).toHaveLength(3);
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

		it("mutates primitive fields without structured cloning", () => {
			const store = setup();
			const cloned = vi.spyOn(globalThis, "structuredClone");

			store.mutate((draft) => {
				draft.tickets[0].title = "Changed";
				draft.language = "cs";
			});
			expect(cloned).not.toHaveBeenCalled();
			expect(store.query((state) => state).tickets[0].title).toBe("Changed");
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
			store.mutate((draft) => {
				draft.tickets.length = 0;
			});
			expect(store.query((state) => state).tickets).toStrictEqual([]);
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

		it("gives a snapshot item from another store a new identity", () => {
			const store = setup();
			const foreign = setup().query((state) => state).tickets[0];
			const assignee = store.query((state) => state).tickets[0].assignee;

			store.mutate((draft) => {
				draft.tickets = [foreign];
			});

			expect(store.query((state) => state).tickets).toStrictEqual([foreign]);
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
			expect(Object.keys(listener.mock.calls[0][0])).toContain("first");
		});

		it.each<{ name: string; recipe: (draft: InferStateType<typeof assignedSchema>) => void }>([
			{ name: "an empty recipe", recipe: () => {} },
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

		it("validates only the final result", () => {
			const store = setupItems();

			store.mutate((draft) => {
				Reflect.set(draft.tickets[0], "title", 42);
				Reflect.set(draft.tickets[0], "extra", true);
				draft.tickets[0].title = "Valid";
				Reflect.deleteProperty(draft.tickets[0], "extra");
				draft.tickets.reverse();
				draft.tickets.reverse();
			});
			expect(store.query((state) => state).tickets[0].title).toBe("Valid");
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

		it("preserves surviving item entities while removing items", () => {
			const store = setupItems();
			const before = store.query((state) => state);

			store.mutate((draft) => {
				draft.tickets[0].assignee.name = "Cy";
				const removed = draft.tickets.pop();

				if (removed) removed.title = "Detached";
			});
			expect(store.query((state) => state).tickets).toHaveLength(1);
			expect(store.query((state) => state).tickets[0].tags).toBe(before.tickets[0].tags);
			expect(store.query((state) => state).tickets[0].assignee.name).toBe("Cy");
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
		type Ticket = InferStateType<typeof assignedSchema>["tickets"][number];

		it("reads the collection once for a one-field item mutation", () => {
			const store = setup();
			const lists = vi.spyOn(RGA.prototype, "current", "get");

			store.mutate((draft) => {
				draft.tickets[1].title = "Changed";
			});

			expect(lists).toHaveBeenCalledOnce();
			expect(store.query((state) => state).tickets[1].title).toBe("Changed");
		});

		it("fills no other item for a one-field item mutation", () => {
			const store = setup();
			const maps = vi.spyOn(GMap.prototype, "current", "get");

			store.mutate((draft) => {
				draft.tickets[1].assignee.name = "Cy";
			});

			expect(maps.mock.calls.length).toBeLessThanOrEqual(3);
			expect(store.query((state) => state).tickets[1].assignee.name).toBe("Cy");
		});

		it("reads nothing for a recipe that changes nothing", () => {
			const store = setup();
			const lists = vi.spyOn(RGA.prototype, "current", "get");
			const maps = vi.spyOn(GMap.prototype, "current", "get");

			store.mutate(() => {});

			expect(lists).not.toHaveBeenCalled();
			expect(maps).not.toHaveBeenCalled();
		});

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

		it("writes back an item kept from a recipe that throws", () => {
			const store = setup();

			let kept: Ticket | undefined;

			expect(() =>
				store.mutate((draft) => {
					kept = draft.tickets[0];
					expect(kept.title).toBe("First");
					throw new Error("stop");
				}),
			).toThrow("stop");
			store.mutate((draft) => {
				draft.tickets[0].title = "Changed";
			});
			store.mutate((draft) => {
				if (kept) draft.tickets = [kept];
			});

			expect(store.query((state) => state).tickets.map(({ title }) => title)).toStrictEqual(["First"]);
		});

		it("edits an item found by scanning the collection", () => {
			const store = setup();
			const before = store.query((state) => state);

			store.mutate((draft) => {
				const found = draft.tickets.find((item) => item.title === "Second");

				if (found) found.title = "Found";
			});

			expect(store.query((state) => state).tickets.map(({ title }) => title)).toStrictEqual(["First", "Found"]);
			expect(store.query((state) => state).tickets[0]).toBe(before.tickets[0]);
		});

		it("reconciles only the edited item after scanning the collection", () => {
			const store = setup();
			const lookups = vi.spyOn(RGA.prototype, "get");

			store.mutate((draft) => {
				const found = draft.tickets.find((item) => item.title === "First");

				if (found) found.assignee.name = "Cy";
			});

			expect(lookups).not.toHaveBeenCalled();
			expect(store.query((state) => state).tickets.map(({ assignee }) => assignee.name)).toStrictEqual(["Cy", "Bob"]);
		});

		it("pushes a spread draft item as a new item", () => {
			const store = setup();

			store.mutate((draft) => {
				draft.tickets.push({ ...draft.tickets[0], assignee: { ...draft.tickets[0].assignee } });
			});

			expect(store.query((state) => state).tickets.map(({ title }) => title)).toStrictEqual([
				"First",
				"Second",
				"First",
			]);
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

		describe.each([
			{ order: "a before b", schema: new Schema({ a: array(item), b: array(item) }) },
			{ order: "b before a", schema: new Schema({ b: array(item), a: array(item) }) },
		])("with collections declared $order", ({ schema }) => {
			it("swaps two collections", () => {
				const store = new Store(schema);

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
		});

		describe.each([
			{ order: "x before y", schema: new Schema({ x: person, y: person }) },
			{ order: "y before x", schema: new Schema({ y: person, x: person }) },
		])("with objects declared $order", ({ schema }) => {
			it("swaps two objects", () => {
				const store = new Store(schema);

				store.mutate((draft) => {
					draft.x.name = "X";
					draft.y.name = "Y";
				});
				store.mutate((draft) => {
					const x = draft.x;

					draft.x = draft.y;
					draft.y = x;
				});

				expect(store.query((state) => state)).toStrictEqual({ x: { name: "Y" }, y: { name: "X" } });
			});
		});

		describe.each([
			{ order: "tickets before archive", schema: new Schema({ tickets: array(item), archive: array(item) }) },
			{ order: "archive before tickets", schema: new Schema({ archive: array(item), tickets: array(item) }) },
		])("with collections declared $order", ({ schema }) => {
			it("keeps the items of a collection that is moved and then cleared", () => {
				const store = new Store(schema);

				store.mutate((draft) => {
					draft.tickets.push({ title: "A" }, { title: "B" });
				});
				store.mutate((draft) => {
					draft.archive = draft.tickets;
					draft.tickets = [];
				});

				expect(titles(store.query((state) => state).archive)).toStrictEqual(["A", "B"]);
				expect(store.query((state) => state).tickets).toStrictEqual([]);
			});
		});

		describe.each([
			{ order: "x before y", schema: new Schema({ x: object({ child: person }), y: object({ child: person }) }) },
			{ order: "y before x", schema: new Schema({ y: object({ child: person }), x: object({ child: person }) }) },
		])("with nested objects declared $order", ({ schema }) => {
			it("swaps two objects with unread nested objects", () => {
				const store = new Store(schema);

				store.mutate((draft) => {
					draft.x.child.name = "X";
					draft.y.child.name = "Y";
				});
				store.mutate((draft) => {
					const x = draft.x;

					draft.x = draft.y;
					draft.y = x;
				});

				expect(store.query((state) => state)).toStrictEqual({
					x: { child: { name: "Y" } },
					y: { child: { name: "X" } },
				});
			});
		});

		describe.each([
			{
				order: "x before y",
				schema: new Schema({ x: object({ items: array(item) }), y: object({ items: array(item) }) }),
			},
			{
				order: "y before x",
				schema: new Schema({ y: object({ items: array(item) }), x: object({ items: array(item) }) }),
			},
		])("with objects holding collections declared $order", ({ schema }) => {
			it("swaps two objects with unread collections", () => {
				const store = new Store(schema);

				store.mutate((draft) => {
					draft.x.items.push({ title: "X1" }, { title: "X2" });
					draft.y.items.push({ title: "Y1" });
				});
				store.mutate((draft) => {
					const x = draft.x;

					draft.x = draft.y;
					draft.y = x;
				});

				expect(titles(store.query((state) => state).x.items)).toStrictEqual(["Y1"]);
				expect(titles(store.query((state) => state).y.items)).toStrictEqual(["X1", "X2"]);
			});
		});

		it("keeps an inner mutation's write that the outer recipe never read", () => {
			const store = setup();

			store.mutate((outer) => {
				store.mutate((inner) => {
					inner.language = "cs";
				});
				outer.tickets[0].title = "Outer";
			});

			expect(store.query((state) => state).language).toBe("cs");
			expect(store.query((state) => state).tickets[0].title).toBe("Outer");
		});

		it("keeps the outer copy of a map it read before an inner mutation", () => {
			const store = setup();

			store.mutate((outer) => {
				expect(outer.language).toBe("en");
				store.mutate((inner) => {
					inner.language = "cs";
				});
				outer.tickets[0].title = "Outer";
			});

			expect(store.query((state) => state).language).toBe("en");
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
		it("passes every changed field, encoded, in one call", () => {
			const store = new Store(ticketsSchema);
			const listener = listen(store);

			store.mutate((draft) => {
				draft.language = "cs";
				draft.tickets.push({ title: "A" });
			});

			expect(listener).toHaveBeenCalledExactlyOnceWith({
				language: store.encode().data.language,
				tickets: store.encode().data.tickets,
			});
		});

		it("doesn't encode changes until a listener reads them", () => {
			const store = new Store(ticketsSchema);
			const encode = vi.spyOn(Codec.prototype, "encode");
			const listener = listen(store);

			store.mutate((draft) => {
				draft.language = "cs";
			});

			const changes = listener.mock.calls[0][0];

			expect(Object.keys(changes)).toStrictEqual(["language"]);
			expect(encode).not.toHaveBeenCalled();
			expect(changes.language).toBe(changes.language);
			expect(encode).toHaveBeenCalledOnce();
		});

		it("publishes one final snapshot per mutation and ignores returned values", () => {
			const store = setup();
			const observed: unknown[] = [];
			const listener = vi.fn(() => {
				observed.push(store.query((state) => state));
			});

			store.onChange(listener);
			store.mutate((draft) => {
				draft.language = "cs";
				draft.tickets[0].title = "Changed";

				return { language: "ignored", tickets: [] };
			});
			expect(listener).toHaveBeenCalledExactlyOnceWith({
				tickets: expect.objectContaining({ key: "tickets" }),
				language: expect.objectContaining({ key: "language" }),
			});
			expect(observed).toStrictEqual([store.query((state) => state)]);
			expect(store.query((state) => state).language).toBe("cs");
			expect(store.query((state) => state).tickets[0].title).toBe("Changed");
		});

		it("delivers mutations made by a listener as a separate notification", () => {
			const store = setup();
			const observed: string[][] = [];

			store.onChange((changes) => {
				const keys = Object.keys(changes);

				observed.push(keys);

				if (keys.includes("language")) {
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

		it("calls every listener when one unsubscribes during notification", () => {
			const store = new Store(ticketsSchema);
			const unsubscribe = store.onChange(() => unsubscribe());
			const second = listen(store);

			store.mutate((draft) => {
				draft.language = "cs";
			});

			expect(second).toHaveBeenCalledOnce();
		});
	});

	describe("merges", () => {
		it("merges an encoded field from another store and notifies once", () => {
			const remote = new Store(ticketsSchema);
			const store = new Store(ticketsSchema);
			const listener = listen(store);

			remote.mutate((draft) => {
				draft.language = "cs";
			});
			store.merge({ language: remote.encode().data.language });

			expect(store.query((state) => state).language).toBe("cs");
			expect(listener).toHaveBeenCalledExactlyOnceWith({ language: expect.objectContaining({ key: "language" }) });
		});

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

		it("notifies once when a merge changes several fields of one entry", () => {
			const store = new Store(new Schema({ profile: object({ name: string(), score: number() }) }));
			const listener = listen(store);

			store.merge({
				profile: new GMap(
					{ name: new LWWRegister("Ann", "name", Time.now()), score: new LWWRegister(5, "score", Time.now()) },
					"profile",
				).encode(),
			});
			expect(store.query((state) => state).profile).toStrictEqual({ name: "Ann", score: 5 });
			expect(listener).toHaveBeenCalledOnce();
		});

		it("throws when merging a value that can't be decoded", () => {
			expect(() => new Store(ticketsSchema).merge({ language: { nope: true } })).toThrow(EncodedEntityMalformedError);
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
			expect(listener).toHaveBeenCalledExactlyOnceWith({
				tickets: expect.objectContaining({ key: "tickets" }),
				language: expect.objectContaining({ key: "language" }),
			});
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

		it("ignores a merge into an unknown or inherited field or with another field's value", () => {
			const store = new Store(ticketsSchema);
			const before = store.query((state) => state);
			const listener = listen(store);

			store.merge({ missing: store.encode().data.language });
			store.merge({ constructor: new LWWRegister("x", "constructor", Time.now()).encode() });
			store.merge({ language: store.encode().data.tickets });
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

		it("completes a merged item without minting timestamps", () => {
			const store = new Store(assignedSchema);
			const remote = new RGA([new GMap({}, "item")], "tickets");
			const now = vi.spyOn(Time, "now");

			store.merge({ tickets: remote.encode() });

			expect(store.query((state) => state).tickets).toStrictEqual([{ title: "", assignee: { name: "" } }]);
			expect(now).not.toHaveBeenCalled();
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
			const comment = object({ body: string(), author: string() });
			const current = new Schema({ tickets: array(object({ title: string(), comments: array(comment) })) });

			it("fills a field added after the item was saved", () => {
				const older = new Store(new Schema({ tickets: array(object({ title: string() })) }));
				const store = new Store(current);

				older.mutate((draft) => {
					draft.tickets.push({ title: "Old" });
				});
				store.merge({ tickets: older.encode().data.tickets });

				expect(store.query((state) => state).tickets).toStrictEqual([{ title: "Old", comments: [] }]);
			});

			it("fills a field missing from a nested item", () => {
				const older = new Store(
					new Schema({ tickets: array(object({ title: string(), comments: array(object({ body: string() })) })) }),
				);
				const store = new Store(current);

				older.mutate((draft) => {
					draft.tickets.push({ title: "Old", comments: [{ body: "Hi" }] });
				});
				store.merge({ tickets: older.encode().data.tickets });

				expect(store.query((state) => state).tickets).toStrictEqual([
					{ title: "Old", comments: [{ body: "Hi", author: "" }] },
				]);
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

			it("keeps every item when a nested field changed kind", () => {
				const older = new Store(new Schema({ tickets: array(object({ title: string(), comments: string() })) }));
				const store = new Store(current);

				older.mutate((draft) => {
					draft.tickets.push({ title: "First", comments: "none" }, { title: "Second", comments: "none" });
				});
				store.merge({ tickets: older.encode().data.tickets });

				expect(store.query((state) => state).tickets).toStrictEqual([
					{ title: "First", comments: [] },
					{ title: "Second", comments: [] },
				]);
			});

			it("keeps local values when an older copy of the same item arrives", () => {
				const store = new Store(current);
				const older = Time.now();
				const item = createReconciler(current.properties.tickets.items).create(
					{ title: "New", comments: [{ body: "Hi", author: "Ann" }] },
					"t1",
				);
				const stale = new GMap({ title: new LWWRegister("Stale", "title", older) }, "t1");

				store.merge({ tickets: new RGA([item], "tickets").encode() });
				store.merge({ tickets: new RGA([stale], "tickets").encode() });

				expect(store.query((state) => state).tickets).toStrictEqual([
					{ title: "New", comments: [{ body: "Hi", author: "Ann" }] },
				]);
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

			it("merges an item whose undeclared field changed kind", () => {
				const store = new Store(new Schema({ tickets: array(object({ title: string(), note: string() })) }));
				const listener = listen(store);
				const first = new GMap(
					{
						title: new LWWRegister("A", "title", Time.now()),
						note: new LWWRegister("n", "note", Time.now()),
						extra: new LWWRegister("x", "extra", Time.now()),
					},
					"t1",
				);
				const second = new GMap(
					{
						title: new LWWRegister("B", "title", Time.now()),
						note: new LWWRegister("m", "note", Time.now()),
						extra: new GMap({}, "extra"),
					},
					"t1",
				);

				store.merge({ tickets: new RGA([first], "tickets").encode() });

				expect(() => store.merge({ tickets: new RGA([second], "tickets").encode() })).not.toThrow();
				expect(store.query((state) => state).tickets).toStrictEqual([{ title: "B", note: "m" }]);
				expect(listener).toHaveBeenCalledTimes(2);
			});

			it("drops new list items of another kind", () => {
				const store = new Store(assignedSchema);

				store.merge({ tickets: new RGA([new LWWRegister("oops", "r1", Time.now())], "tickets").encode() });

				expect(store.query((state) => state).tickets).toStrictEqual([]);
			});

			it("keeps a local item when a remote copy of it has another kind", () => {
				const store = setupLocalItem();

				expect(() =>
					store.merge({ tickets: new RGA([new LWWRegister("oops", "t1", Time.now())], "tickets").encode() }),
				).not.toThrow();
				expect(store.query((state) => state).tickets).toStrictEqual([{ title: "Local", assignee: { name: "Ann" } }]);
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
		it("encodes every top-level field", () => {
			const store = new Store(assignedSchema);

			store.mutate((draft) => {
				draft.language = "cs";
			});

			const { key, data } = store.encode();

			expect(key).toBe("state");
			expect(Object.keys(data)).toStrictEqual(["tickets", "language"]);
			expect(data.language).toMatchObject({ key: "language", data: "cs", metadata: { kind: "LWWRegister" } });
		});

		it("encodes a collection as items of field entities with their timestamps", () => {
			const items = new RGA([createReconciler(ticket).create({ title: "A" }, "item-1")], "tickets");

			expect(items.encode()).toMatchObject({
				metadata: { kind: "RGA" },
				data: [
					{
						key: "item-1",
						metadata: { kind: "GMap" },
						data: {
							title: {
								data: "A",
								metadata: { kind: "LWWRegister", timestamp: expect.not.stringMatching(/^1970-/) },
							},
						},
					},
				],
			});
		});

		it("round-trips a captured tree through restore without minting timestamps", () => {
			const saved = new RGA([createReconciler(ticket).create({ title: "A" }, "item-1")], "tickets").encode();
			const now = vi.spyOn(Time, "now");
			const restored = new RGA<Entity>([], "tickets");
			const decoded = new Codec().decode(saved);

			RGA.assert(decoded);

			restored.merge(decoded);

			expect(now).not.toHaveBeenCalled();
			expect(restored.encode()).toStrictEqual(saved);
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
		let copy: Record<string, unknown> = {};

		newer.mutate((draft) => {
			draft.settings.theme = "dark";
		});
		older.merge(newer.encode().data);
		older.mutate((draft) => {
			hasTheme = "theme" in draft.settings;
			keys = Object.keys(draft.settings);
			copy = { ...draft.settings };
			draft.settings.language = "cs";
		});
		newer.merge(older.encode().data);

		expect(hasTheme).toBe(false);
		expect(keys).toStrictEqual(["language"]);
		expect(copy).not.toHaveProperty("theme");
		expect(newer.query((state) => state.settings)).toStrictEqual({ language: "cs", theme: "dark" });
		expect(older.query((state) => state.settings)).toStrictEqual({ language: "cs" });
		expect(JSON.stringify(older.encode().data.settings)).toContain("dark");
	});

	it("keeps a newer version's nested object through an older replica", () => {
		const newer = new Store(
			new Schema({
				tickets: array(object({ title: string() })),
				settings: object({ language: string(), display: object({ font: string() }) }),
			}),
		);
		const older = new Store(v1);

		newer.mutate((draft) => {
			draft.settings.display.font = "mono";
		});
		older.merge(newer.encode().data);
		older.mutate((draft) => {
			draft.settings.language = "cs";
		});
		newer.merge(older.encode().data);

		expect(older.query((state) => state.settings)).toStrictEqual({ language: "cs" });
		expect(newer.query((state) => state.settings)).toStrictEqual({ language: "cs", display: { font: "mono" } });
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
