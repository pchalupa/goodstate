// @vitest-environment jsdom
import { array, type Infer, object, Schema, string } from "@goodstate/schema";
import { Store } from "@goodstate/store";
import { act, cleanup, render, screen } from "@testing-library/react";
import { startTransition, Suspense, useState, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, expectTypeOf, it, vi } from "vitest";

import { useQuery } from "./index";

const schema = new Schema({
	tickets: array(object({ id: string(), title: string(), status: string() })),
	language: string(),
});

const setup = () => {
	const store = new Store(schema);

	store.mutate((draft) => {
		draft.tickets.push(
			{ id: "1", title: "First", status: "todo" },
			{ id: "2", title: "Second", status: "done" },
			{ id: "3", title: "Third", status: "done" },
		);
		draft.language = "en";
	});

	return store;
};

const mount = async (ui: ReactNode) => {
	const rendered = await act(async () => render(<Suspense fallback="loading">{ui}</Suspense>));

	return {
		rerender: (next: ReactNode) => act(async () => rendered.rerender(<Suspense fallback="loading">{next}</Suspense>)),
		unmount: () => act(async () => rendered.unmount()),
	};
};

describe("@goodstate/react", () => {
	afterEach(() => {
		cleanup();
	});

	describe("useQuery", () => {
		it("renders selected items and updates only when their data changes", async () => {
			const store = setup();
			const rendered = vi.fn();
			const Column = () => {
				const tickets = useQuery(store, (data) => data.tickets.filter((ticket) => ticket.status === "todo"));

				rendered();

				return (
					<ul>
						{tickets.map((ticket) => (
							<li key={ticket.id}>{ticket.title}</li>
						))}
					</ul>
				);
			};

			await mount(<Column />);
			const renders = rendered.mock.calls.length;

			await act(async () =>
				store.mutate((draft) => {
					draft.tickets[1].title = "Elsewhere";
					draft.language = "cs";
				}),
			);
			expect(rendered).toHaveBeenCalledTimes(renders);
			expect(screen.getAllByRole("listitem")).toHaveLength(1);

			await act(async () =>
				store.mutate((draft) => {
					draft.tickets[0].title = "Changed";
				}),
			);
			expect(screen.getByText("Changed")).toBeDefined();
			expect(rendered.mock.calls.length).toBeGreaterThan(renders);
		});

		it("returns the previous object when a rerender selects an equal result", async () => {
			const store = setup();
			const results: unknown[] = [];
			const Column = ({ pass }: { pass: number }) => {
				results.push(useQuery(store, (data) => data.tickets.filter((ticket) => ticket.status === "done")));

				return <span>{pass}</span>;
			};
			const { rerender } = await mount(<Column pass={0} />);

			await rerender(<Column pass={1} />);

			expect(results.length).toBeGreaterThan(1);
			expect(new Set(results).size).toBe(1);
		});

		it("uses a changed captured prop without requiring a store mutation", async () => {
			const store = setup();
			const Column = ({ status }: { status: string }) => {
				const titles = useQuery(store, (data) =>
					data.tickets.filter((ticket) => ticket.status === status).map((ticket) => ticket.title),
				);

				return <span>{titles.join(",")}</span>;
			};
			const { rerender } = await mount(<Column status="todo" />);

			expect(screen.getByText("First")).toBeDefined();
			await rerender(<Column status="done" />);
			expect(screen.getByText("Second,Third")).toBeDefined();
		});

		it("keeps the committed subscription's selector when a concurrent render suspends", async () => {
			const store = setup();
			const evaluated: string[] = [];
			const Column = ({ status }: { status: string }) => {
				const titles = useQuery(store, (data) => {
					evaluated.push(status);

					return data.tickets.filter((ticket) => ticket.status === status).map((ticket) => ticket.title);
				});

				if (status === "done") throw new Promise(() => {});

				return <span>{titles.join(",")}</span>;
			};
			const App = () => {
				const [status, setStatus] = useState("todo");

				return (
					<>
						<button type="button" onClick={() => startTransition(() => setStatus("done"))}>
							Switch
						</button>
						<Column status={status} />
					</>
				);
			};

			await mount(<App />);
			await act(async () => screen.getByRole("button").click());
			expect(evaluated).toContain("done");
			evaluated.length = 0;

			await act(async () =>
				store.mutate((draft) => {
					draft.tickets[0].title = "Changed";
				}),
			);
			expect(evaluated[0]).toBe("todo");
			expect(screen.getByText("Changed")).toBeDefined();
		});

		it("infers scalar, derived, optional and readonly collection selections", async () => {
			const store = setup();
			const Typed = () => {
				const language = useQuery(store, (data) => data.language);
				const count = useQuery(store, (data) => data.tickets.length);
				const tickets = useQuery(store, (data) => data.tickets);
				const ticket = useQuery(store, (data) => data.tickets.find((item) => item.id === "missing"));

				expectTypeOf(language).toEqualTypeOf<string>();
				expectTypeOf(count).toEqualTypeOf<number>();
				expectTypeOf(tickets).toEqualTypeOf<
					ReadonlyArray<{ readonly id: string; readonly title: string; readonly status: string }>
				>();
				expectTypeOf(ticket).toEqualTypeOf<
					{ readonly id: string; readonly title: string; readonly status: string } | undefined
				>();

				return <span>{`${language}:${count}:${ticket?.title ?? "missing"}`}</span>;
			};

			await mount(<Typed />);
			expect(screen.getByText("en:3:missing")).toBeDefined();
		});

		it("reports a mistyped selector on the selector instead of the store", () => {
			const store = setup();
			const selectTickets = (data: Infer<typeof schema>) => data.tickets;
			const Count = () => {
				const tickets = useQuery(
					store,
					// @ts-expect-error Query results are readonly.
					selectTickets,
				);

				return <span>{tickets.length}</span>;
			};

			expect(renderToString(<Count />)).toBe("<span>3</span>");
		});

		it("renders on the server", () => {
			const store = setup();
			const Language = () => <span>{useQuery(store, (data) => data.language)}</span>;

			expect(renderToString(<Language />)).toBe("<span>en</span>");
		});

		it("keeps a stable selector's result without rerunning it when rerendered without a store change", async () => {
			const store = setup();
			const selector = vi.fn((data: { readonly language: string }) => new Map([["language", data.language]]));
			const results: unknown[] = [];
			const Language = ({ pass }: { pass: number }) => {
				results.push(useQuery(store, selector));

				return <span>{pass}</span>;
			};
			const { rerender } = await mount(<Language pass={0} />);
			const calls = selector.mock.calls.length;

			await rerender(<Language pass={1} />);
			await rerender(<Language pass={2} />);

			expect(results.length).toBeGreaterThan(1);
			expect(new Set(results).size).toBe(1);
			expect(selector).toHaveBeenCalledTimes(calls);
		});

		it("stops selecting once the component unmounts", async () => {
			const store = setup();
			const selector = vi.fn((data: { readonly language: string }) => data.language);
			const Language = () => <span>{useQuery(store, selector)}</span>;
			const { unmount } = await mount(<Language />);

			await unmount();
			selector.mockClear();
			await act(async () =>
				store.mutate((draft) => {
					draft.language = "cs";
				}),
			);

			expect(selector).not.toHaveBeenCalled();
		});

		it("updates without a suspense boundary when another component mutates the store", async () => {
			const store = new Store(schema);
			const Writer = () => (
				<button
					type="button"
					onClick={() =>
						store.mutate((draft) => {
							draft.language = "cs";
						})
					}
				>
					Switch
				</button>
			);
			const Label = () => <span>{useQuery(store, (data) => data.language) || "empty"}</span>;

			render(
				<>
					<Writer />
					<Label />
				</>,
			);
			expect(screen.getByText("empty")).toBeDefined();
			await act(async () => screen.getByRole("button").click());
			expect(screen.getByText("cs")).toBeDefined();
		});

		it("keeps one subscription across rerenders with an inline selector", async () => {
			const store = setup();
			const subscribe = vi.spyOn(store, "onChange");
			const Language = ({ pass }: { pass: number }) => (
				<span>{`${pass}:${useQuery(store, (data) => data.language)}`}</span>
			);
			const { rerender } = await mount(<Language pass={0} />);

			await rerender(<Language pass={1} />);
			await rerender(<Language pass={2} />);

			expect(screen.getByText("2:en")).toBeDefined();
			expect(subscribe).toHaveBeenCalledTimes(1);
		});

		it("reads and follows another store once it receives it", async () => {
			const first = setup();
			const second = new Store(schema);
			const Language = ({ store }: { store: Store<typeof schema> }) => (
				<span>{useQuery(store, (data) => data.language) || "empty"}</span>
			);
			const { rerender } = await mount(<Language store={first} />);

			expect(screen.getByText("en")).toBeDefined();
			await rerender(<Language store={second} />);
			expect(screen.getByText("empty")).toBeDefined();

			await act(async () => {
				first.mutate((draft) => {
					draft.language = "de";
				});
				second.mutate((draft) => {
					draft.language = "cs";
				});
			});
			expect(screen.getByText("cs")).toBeDefined();
		});
	});
});
