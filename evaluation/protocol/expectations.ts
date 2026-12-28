import type { Session } from "../harness/results/records.ts";

const ticket = "Fix the sign-in error";
/** The starting ticket's only card, as the board renders it after it is moved to In progress and set to High. */
const inProgressHighCard = [{ column: "In progress", priority: "High" }];
/** The starting ticket's only card, as the board renders it in the Done column. */
const doneCard = [{ column: "Done" }];
const board = "Evaluation";
const declaredTicketFields = [
	"assignee",
	"comments",
	"description",
	"id",
	"labels",
	"links",
	"priority",
	"status",
	"title",
];

/** Titles of the tickets scenario 7 creates: `<side>-<cycle>-<edit>` for 10 cycles and 2 edits per side, sorted. */
const cycleTitles = ["A", "B"]
	.flatMap((side) =>
		Array.from({ length: 10 }, (_, cycle) => [`${side}-${cycle + 1}-1`, `${side}-${cycle + 1}-2`]).flat(),
	)
	.toSorted();

/**
 * Estimated lower bounds of one update's delay in ms, by board size and profile: the round trip plus the compressed
 * push up and `entries` event down.
 */
const propagationLowerBoundMs = {
	"10": { "dense-4g": 42, "slow-4g": 174, "regular-3g": 327 },
	"1000": { "dense-4g": 204, "slow-4g": 1_773, "regular-3g": 2_701 },
};

/** Profiles expected to exceed the 10 s missing timeout, by board size. */
const missingProfiles = { "10": [], "1000": [] };

/** What the export reads as without Goodstate, at the paths `JSON.parse` alone reaches. */
const exportWithoutGoodstate = {
	readableWithoutGoodstate: true,
	plainValues: {
		boardName: board,
		ticket: { title: "Edited offline before export", status: "backlog", priority: "medium" },
	},
	paths: {
		boardName: "content.boards.data[*].data.name.data",
		title: "content.boards.data[*].data.tickets.data[*].data.title.data",
		status: "content.boards.data[*].data.tickets.data[*].data.status.data",
		priority: "content.boards.data[*].data.tickets.data[*].data.priority.data",
	},
	needsGoodstate: ["**.metadata.timestamp", "**.metadata.tombstones", "**.metadata.positions"],
};

/** Expected values per scenario id and session, as fixed in `protocol.md` before any run. */
export const expectations = {
	"2a": {
		A: {
			afterEdit: { ticket: { title: ticket, status: "in-progress", priority: "high" }, cards: inProgressHighCard },
			appLoaded: true,
			afterReopen: { ticket: { title: ticket, status: "in-progress" }, cards: [{ column: "In progress" }] },
		},
	},
	"3": {
		A: { ticket: { title: ticket, status: "in-progress", priority: "high" }, cards: inProgressHighCard },
		B: { ticket: { title: ticket, status: "in-progress", priority: "high" }, cards: inProgressHighCard },
	},
	"4": {
		A: { direction: "B->A", propagationLowerBoundMs, missingProfiles, largerBoardSlower: true },
		B: { direction: "A->B", propagationLowerBoundMs, missingProfiles, largerBoardSlower: true },
	},
	"4a": {
		A: { waitsForServer: false, missing: 0 },
		B: { waitsForServer: false, missing: 0 },
	},
	"4b": {
		A: { warmAboutOnline: true, coldSlowerThanWarm: true, largerBoardSlower: true, missing: 0 },
	},
	"5a": {
		A: { winner: "A", ticket: { title: "Renamed on A" } },
		B: { winner: "A", ticket: { title: "Renamed on A" } },
	},
	"5b": {
		A: { winner: "B", ticket: { title: ticket, status: "done" }, columnsShowingCard: 1 },
		B: { winner: "B", ticket: { title: ticket, status: "done" }, columnsShowingCard: 1 },
	},
	"6": {
		A: { ticket: null },
		B: { ticket: null },
	},
	"7": {
		A: { createdTitles: cycleTitles, eachExactlyOnce: true },
		B: { createdTitles: cycleTitles, eachExactlyOnce: true },
	},
	"8": {
		A: {
			appLoaded: true,
			afterRestart: { ticket: { title: ticket, status: "done" }, cards: doneCard },
			ticket: { title: ticket, status: "done" },
			cards: doneCard,
		},
		B: { ticket: { title: ticket, status: "done" }, cards: doneCard },
	},
	"9": {
		A: { ticket: { title: ticket, status: "in-progress", priority: "high" } },
		A2: { ticket: { title: ticket, status: "in-progress", priority: "high" } },
		B: { ticket: { title: ticket, status: "in-progress", priority: "high" } },
	},
	"10": {
		A: {
			exportedTicket: { title: "Edited offline before export", status: "backlog", priority: "medium" },
			...exportWithoutGoodstate,
		},
	},
	"11a": {
		C: {
			afterImport: { boardName: board, tickets: [{ title: ticket, status: "backlog", priority: "medium" }] },
			afterEdit: { ticket: { title: "Edited without a server" } },
			afterRestart: { ticket: { title: "Edited without a server" } },
		},
	},
	"11b": {
		A: {
			tickets: [
				{ title: "Only in the export", status: "backlog", priority: "low" },
				{ title: "Renamed on B after export", status: "backlog", priority: "high" },
			],
			duplicateIds: 0,
		},
		B: {
			tickets: [
				{ title: "Only in the export", status: "backlog", priority: "low" },
				{ title: "Renamed on B after export", status: "backlog", priority: "high" },
			],
			duplicateIds: 0,
		},
		C: {
			afterImport: {
				boardName: board,
				tickets: [
					{ title: ticket, status: "backlog", priority: "medium" },
					{ title: "Only in the export", status: "backlog", priority: "low" },
				],
			},
			tickets: [
				{ title: "Only in the export", status: "backlog", priority: "low" },
				{ title: "Renamed on B after export", status: "backlog", priority: "high" },
			],
			duplicateIds: 0,
		},
	},
	"11c": {
		A: {
			exportedTicket: { title: ticket, status: "backlog", priority: "medium" },
			afterImport: { boardName: board, ticket: null },
		},
		B: { ticket: null },
		server: { ticket: null },
	},
	"13": {
		A: { reconnects: 0 },
		B: {
			reconnects: 0,
			missing: 0,
			stallEndToDisplay: "about scenario 4's A->B delay under regular-3g on 10 tickets (lower bound 327 ms)",
			editToDisplay: "stall length minus 200 ms plus stallEndToDisplay",
		},
	},
	"14a": {
		A: { winner: "A", userExpects: "B", ticket: { title: "Renamed on A" } },
		B: { winner: "A", userExpects: "B", ticket: { title: "Renamed on A" } },
	},
	"14b": {
		A: { winner: "B", userExpects: "B", ticket: { title: "Renamed on B" } },
		B: { winner: "B", userExpects: "B", ticket: { title: "Renamed on B" }, stampAheadOfRealTime: "about the skew" },
	},
	"14c": {
		A: { winner: "A", userExpects: "A", ticket: { title: "Renamed on A" } },
		B: { winner: "A", userExpects: "A", ticket: { title: "Renamed on A" } },
	},
	"15a": {
		A: { ticket: { title: "Renamed on the old build", estimate: 5 }, consoleErrors: 0 },
		B: {
			beforeRename: { ticketKeys: declaredTicketFields },
			ticket: { title: "Renamed on the old build" },
			consoleErrors: 0,
		},
		server: { ticket: { title: "Renamed on the old build", estimate: 5 } },
	},
	"15b": {
		A: { ticket: { title: "Renamed on the old build", estimate: 5 } },
		B: { ticket: { title: "Renamed on the old build" } },
		server: { ticket: { title: "Renamed on the old build", estimate: 5 } },
	},
	"15c": {
		A: { ticket: { title: "Created on the old build", estimate: 0 }, consoleErrors: 0 },
	},
	"15e": {
		A: {
			afterReview: { ticket: { status: "review" } },
			afterOldEdit: { ticket: { title: "Renamed on the old build", status: "review" } },
		},
		B: {
			afterReview: {
				ticket: { status: "review" },
				cardInAnyColumn: false,
				boardShowsError: true,
				consoleErrorsAtLeast: 1,
			},
			afterOldEdit: { ticket: { title: "Renamed on the old build", status: "review" } },
		},
		server: {
			afterReview: { ticket: { status: "review" } },
			afterOldEdit: { ticket: { title: "Renamed on the old build", status: "review" } },
		},
	},
	"16": {
		server: {
			replicasConverge: true,
			concurrentFieldEditsSurvive: true,
			greatestTimestampWins: true,
			deletedTicketsStayDeleted: true,
			ticketsAppearOnceInOrder: true,
			counterexamples: 0,
		},
	},
	payload: {
		A: { direction: "up", growsLinearlyWithBoardSize: true, contentEncoding: "gzip", compressedSmallerThanRaw: true },
		B: { direction: "down", growsLinearlyWithBoardSize: true, contentEncoding: "gzip", compressedSmallerThanRaw: true },
	},
} satisfies Record<string, Partial<Record<Session, unknown>>>;

/** Names of the verdicts each functional scenario records, as listed in `protocol.md`. */
export const verdictNames: Record<string, readonly string[]> = {
	"2a": ["movedOffline", "acceptsFurtherEdit", "appLoaded", "editRestored"],
	"3": ["statusOnA", "statusOnB", "priorityOnA", "priorityOnB"],
	"5a": ["greaterTimestampWins"],
	"5b": ["greaterTimestampWins", "exactlyOneColumn"],
	"6": ["deletedOnA", "deletedOnB"],
	"7": ["everyEditExactlyOnce"],
	"8": ["appLoaded", "editRestored", "editReachedB"],
	"9": ["statusOnA", "priorityOnA", "statusOnA2", "priorityOnA2", "statusOnB", "priorityOnB"],
	"10": ["exportContainsEdit", "readableWithoutGoodstate"],
	"11a": ["complete", "editable", "survivesRestart"],
	"11b": ["dataAppears", "newerEditsWin", "nothingLost", "noDuplicates"],
	"11c": ["backupHoldsTicket", "deletionSurvivesOnA", "deletionSurvivesOnB", "deletionSurvivesOnServer"],
	"15a": ["fieldSurvivesOnNew", "fieldSurvivesOnServer", "titleReachesNew", "noExtraKeys", "noErrors"],
	"15b": ["fieldSurvivesOnNew", "fieldSurvivesOnServer", "titleReachesNew"],
	"15c": ["shownWithDefaultEstimate", "noErrors"],
	"15e": ["valueReachesOld", "valueSurvivesOnServer", "valueComesBack", "oldBoardFails"],
};

/** A scenario id that has expectations. */
export type ScenarioId = keyof typeof expectations;

const byId: ReadonlyMap<string, Partial<Record<Session, unknown>>> = new Map(Object.entries(expectations));

/** Returns a copy of the expected values of scenario `id`, or throws for an unknown id. */
export function expected<Id extends ScenarioId>(id: Id): (typeof expectations)[Id];
export function expected(id: string): Partial<Record<Session, unknown>>;
export function expected(id: string): Partial<Record<Session, unknown>> {
	const values = byId.get(id);

	if (values === undefined) throw new Error(`No expectations for scenario ${id}`);

	return structuredClone(values);
}
