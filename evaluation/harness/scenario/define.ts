import { type Devices, type Remote, test } from "../../playwright/fixtures.ts";
import { type expectations, expected, type ScenarioId } from "../../protocol/expectations.ts";
import type { NetworkProfile } from "../network/profiles.ts";
import { assertVerdicts, type FunctionalResult, type FunctionalScenario, runFunctional } from "./functional.ts";

/** The longest most functional scenarios may run, below their tests' Playwright timeout. */
const scenarioTimeoutMs = 60_000;

/** What a functional scenario's body receives: the devices, the sync server and the protocol's expected values. */
export interface ScenarioContext<Id extends ScenarioId> {
	devices: Devices;
	remote: Remote;
	wanted: (typeof expectations)[Id];
}

/** How a functional scenario runs: its profile and seed as recorded, and its time limits. */
export interface ScenarioOptions {
	profile?: NetworkProfile;
	seed?: number;
	timeoutMs?: number;
	testTimeoutMs?: number;
}

/** Declares the test `<id> <title>`, which runs `run` as functional scenario `id`, records it and fails on any failed verdict. */
export function functional<Id extends ScenarioId>(
	id: Id,
	title: string,
	run: (context: ScenarioContext<Id>) => Promise<FunctionalResult>,
	{ profile, seed, timeoutMs = scenarioTimeoutMs, testTimeoutMs }: ScenarioOptions = {},
): void {
	test(`${id} ${title}`, async ({ devices, remote, writer }) => {
		const scenario: FunctionalScenario = { scenario: id, profile: profile?.name, seed };

		if (typeof testTimeoutMs === "number") test.setTimeout(testTimeoutMs);

		const record = await runFunctional(
			writer,
			scenario,
			() => run({ devices, remote, wanted: expected(id) }),
			timeoutMs,
		);

		assertVerdicts(record);
	});
}
