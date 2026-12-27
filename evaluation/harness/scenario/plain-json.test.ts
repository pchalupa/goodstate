import { describe, expect, it } from "vitest";

import { readWithoutGoodstate } from "./plain-json.ts";

const register = (value: string) => ({ data: value, metadata: { timestamp: "t" } });

const file = JSON.stringify({
	content: {
		boards: {
			data: [
				{
					data: {
						name: register("Board"),
						tickets: {
							data: [{ data: { title: register("Title"), status: register("backlog"), priority: register("low") } }],
							metadata: { tombstones: [], positions: [] },
						},
					},
				},
			],
			metadata: { tombstones: [] },
		},
	},
});

describe("readWithoutGoodstate", () => {
	it("lists plain values with their JSON paths", () => {
		const reading = readWithoutGoodstate(file);

		expect(reading.boardNames).toStrictEqual([{ path: "content.boards.data[0].data.name.data", value: "Board" }]);
		expect(reading.titles).toStrictEqual([
			{ path: "content.boards.data[0].data.tickets.data[0].data.title.data", value: "Title" },
		]);
		expect(reading.statuses.map(({ value }) => value)).toStrictEqual(["backlog"]);
		expect(reading.priorities.map(({ value }) => value)).toStrictEqual(["low"]);
	});

	it("lists the paths that need Goodstate", () => {
		const { needsGoodstate } = readWithoutGoodstate(file);

		expect(needsGoodstate).toStrictEqual({
			timestamp: [
				"content.boards.data.0.data.name.metadata.timestamp",
				"content.boards.data.0.data.tickets.data.0.data.title.metadata.timestamp",
				"content.boards.data.0.data.tickets.data.0.data.status.metadata.timestamp",
				"content.boards.data.0.data.tickets.data.0.data.priority.metadata.timestamp",
			],
			tombstones: ["content.boards.data.0.data.tickets.metadata.tombstones", "content.boards.metadata.tombstones"],
			positions: ["content.boards.data.0.data.tickets.metadata.positions"],
		});
	});

	it("returns nothing for a file without content", () => {
		const reading = readWithoutGoodstate("{}");

		expect(reading.titles).toStrictEqual([]);
	});
});
