import { array, boolean, enumeration, number, object, Schema, string } from "@goodstate/schema";
import { describe, it } from "vitest";

import { Store } from "./store";

const options = { time: 0, iterations: 200, warmupTime: 0, warmupIterations: 20 };

/** Keeps setup outside the timed sample. */
function fresh<Context>(setup: () => Context) {
	const sample = {
		context: setup(),
		beforeEach() {
			sample.context = setup();
		},
	};

	return sample;
}

describe("Store rows", () => {
	const adjectives =
		"pretty large big small tall short long handsome plain quaint clean elegant easy angry crazy helpful mushy odd unsightly adorable important inexpensive cheap expensive fancy".split(
			" ",
		);
	const colors = "red yellow blue green pink brown purple brown white black orange".split(" ");
	const nouns = "table chair house bbq desk car pony cookie sandwich burger pizza mouse keyboard".split(" ");
	const schema = new Schema({ rows: array(object({ id: number(), label: string() })), selected: number() });

	/** Replays the same rows against a warm projection cache. */
	function setup(initial: number, count = 0) {
		let nextId = 1;
		let seed = 1;

		function random(max: number) {
			seed = (seed * 1_103_515_245 + 12_345) % 2_147_483_648;

			return seed % max;
		}

		function buildRows(length: number) {
			return Array.from({ length }, () => ({
				id: nextId++,
				label: `${adjectives[random(adjectives.length)]} ${colors[random(colors.length)]} ${nouns[random(nouns.length)]}`,
			}));
		}

		const store = new Store(schema);

		if (initial > 0) {
			store.mutate((draft) => {
				draft.rows = buildRows(initial);
			});
		}

		store.query((state) => state);

		return { store, rows: buildRows(count) };
	}

	it("creates 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(0, 1_000));

		await bench("store.mutate()", sample, () => {
			const { store, rows } = sample.context;

			store.mutate((draft) => {
				draft.rows = rows;
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("replaces all 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000, 1_000));

		await bench("store.mutate()", sample, () => {
			const { store, rows } = sample.context;

			store.mutate((draft) => {
				draft.rows = rows;
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("updates every 10th of 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000));

		await bench("store.mutate()", sample, () => {
			const { store } = sample.context;

			store.mutate((draft) => {
				for (let index = 0; index < draft.rows.length; index += 10) {
					draft.rows[index].label += " !!!";
				}
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("finds a row by id in 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000));

		await bench("store.mutate()", sample, () => {
			const { store } = sample.context;
			const id = store.query((state) => state.rows[999].id);

			store.mutate((draft) => {
				const index = draft.rows.findIndex((row) => row.id === id);

				draft.rows[index].label += " !!!";
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("selects a row in 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000));

		await bench("store.mutate()", sample, () => {
			const { store } = sample.context;

			const id = store.query((state) => state.rows[1].id);

			store.mutate((draft) => {
				draft.selected = id;
			});
			store.query((state) => state.selected);

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("swaps 2 of 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000));

		await bench("store.mutate()", sample, () => {
			const { store } = sample.context;

			store.mutate((draft) => {
				[draft.rows[1], draft.rows[998]] = [draft.rows[998], draft.rows[1]];
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("removes a row from 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000));

		await bench("store.mutate()", sample, () => {
			const { store } = sample.context;

			store.mutate((draft) => {
				draft.rows.splice(4, 1);
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("appends a row to 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000, 1));

		await bench("store.mutate()", sample, () => {
			const { store, rows } = sample.context;

			store.mutate((draft) => {
				draft.rows.push(...rows);
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("prepends a row to 1,000 rows", async ({ bench }) => {
		const sample = fresh(() => setup(1_000, 1));

		await bench("store.mutate()", sample, () => {
			const { store, rows } = sample.context;

			store.mutate((draft) => {
				draft.rows.unshift(...rows);
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("moves the last of 1,000 rows to the front", async ({ bench }) => {
		const sample = fresh(() => setup(1_000));

		await bench("store.mutate()", sample, () => {
			const { store } = sample.context;

			store.mutate((draft) => {
				draft.rows.unshift(...draft.rows.splice(-1, 1));
			});

			return store.query((state) => state.rows);
		}).run(options);
	});

	it("reads 1,000 rows after a change", async ({ bench }) => {
		const sample = fresh(() => {
			const { store } = setup(1_000);

			store.mutate((draft) => {
				draft.rows[0].label += " !!!";
			});

			return store;
		});

		await bench("store.query()", sample, () => sample.context.query((state) => state.rows)).run(options);
	});
});

describe("Store tags", () => {
	const schema = new Schema({ tags: array(string()) });

	function setup() {
		const store = new Store(schema);

		store.mutate((draft) => {
			draft.tags = Array.from({ length: 1_000 }, (_, index) => `tag ${index}`);
		});
		store.query((state) => state);

		return store;
	}

	it("removes a tag from 1,000 tags", async ({ bench }) => {
		const sample = fresh(setup);

		await bench("store.mutate()", sample, () => {
			const store = sample.context;

			store.mutate((draft) => {
				draft.tags.splice(4, 1);
			});

			return store.query((state) => state.tags);
		}).run(options);
	});
});

describe("Store settings", () => {
	const schema = new Schema({
		settings: object({
			language: enumeration("en", "cs"),
			notifications: boolean(),
			profile: object({
				name: string(),
				email: string(),
				appearance: object({
					fontSize: number(),
					density: enumeration("compact", "comfortable"),
					theme: object({ mode: enumeration("light", "dark"), accent: string(), contrast: number() }),
				}),
			}),
		}),
	});

	function setup() {
		const store = new Store(schema);

		store.mutate((draft) => {
			draft.settings = {
				language: "en",
				notifications: true,
				profile: {
					name: "Ada",
					email: "ada@example.com",
					appearance: {
						fontSize: 14,
						density: "comfortable",
						theme: { mode: "light", accent: "blue", contrast: 1 },
					},
				},
			};
		});
		store.query((state) => state);

		return store;
	}

	it("writes a field 4 levels deep", async ({ bench }) => {
		const sample = fresh(setup);

		await bench("store.mutate()", sample, () => {
			const store = sample.context;

			store.mutate((draft) => {
				draft.settings.profile.appearance.theme.accent = "green";
			});

			return store.query((state) => state.settings);
		}).run(options);
	});
});
