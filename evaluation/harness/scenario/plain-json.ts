import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

/** A string found in an exported file and the JSON path that holds it. */
interface PlainValue {
	path: string;
	value: string;
}

/** What a plain JSON reading of an exported file found. */
export interface PlainReading {
	boardNames: PlainValue[];
	titles: PlainValue[];
	statuses: PlainValue[];
	priorities: PlainValue[];
	/** Paths of each kind of metadata, which only Goodstate can interpret. */
	needsGoodstate: Record<"timestamp" | "tombstones" | "positions", string[]>;
}

/** Returns the property `key` of an object, or `undefined` for anything else. */
function property(value: unknown, key: string): unknown {
	let result: unknown;

	if (isObject(value)) result = value[key];

	return result;
}

/** Returns a stored list's live rows, or an empty list. */
function rows(value: unknown): readonly unknown[] {
	const data = property(value, "data");
	let live: readonly unknown[] = [];

	if (isArray(data)) live = data;

	return live;
}

/** Reads the string a stored register holds at `field` of a row, with its path. */
function plain(row: unknown, rowPath: string, field: string): PlainValue[] {
	const value = property(property(property(row, "data"), field), "data");
	let found: PlainValue[] = [];

	if (isString(value)) found = [{ path: `${rowPath}.data.${field}.data`, value }];

	return found;
}

/** Records the paths `<path>.<kind>` of the metadata kinds that `metadata` holds. */
function metadataKinds(metadata: object, path: string, found: PlainReading["needsGoodstate"]): void {
	for (const kind of ["timestamp", "tombstones", "positions"] as const) {
		if (kind in metadata) found[kind].push(`${path}.${kind}`);
	}
}

/** Collects the paths below `value` that end in `metadata.<kind>`. */
function metadataPaths(value: unknown, path: string, found: PlainReading["needsGoodstate"]): void {
	if (isObject(value)) {
		for (const [key, child] of Object.entries(value)) {
			const childPath = `${path}.${key}`;

			if (key === "metadata" && isObject(child)) metadataKinds(child, childPath, found);

			metadataPaths(child, childPath, found);
		}
	}
}

/** Reads an exported file with `JSON.parse` only and lists the plain values and the paths that need Goodstate. */
export function readWithoutGoodstate(json: string): PlainReading {
	const file: unknown = JSON.parse(json);
	const reading: PlainReading = {
		boardNames: [],
		titles: [],
		statuses: [],
		priorities: [],
		needsGoodstate: { timestamp: [], tombstones: [], positions: [] },
	};
	const boards = property(property(file, "content"), "boards");

	for (const [boardIndex, board] of rows(boards).entries()) {
		const boardPath = `content.boards.data[${boardIndex}]`;

		reading.boardNames.push(...plain(board, boardPath, "name"));

		for (const [ticketIndex, ticket] of rows(property(property(board, "data"), "tickets")).entries()) {
			const ticketPath = `${boardPath}.data.tickets.data[${ticketIndex}]`;

			reading.titles.push(...plain(ticket, ticketPath, "title"));
			reading.statuses.push(...plain(ticket, ticketPath, "status"));
			reading.priorities.push(...plain(ticket, ticketPath, "priority"));
		}
	}

	metadataPaths(property(file, "content"), "content", reading.needsGoodstate);

	return reading;
}
