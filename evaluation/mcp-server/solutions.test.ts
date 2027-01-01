import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { gradeRun } from "./grade.ts";
import { serverCommand } from "./server-command.ts";
import { careless, connectTools, type Solution, solutions } from "./solutions.ts";
import { findTask, type Task, tasks } from "./tasks.ts";

/** Solves a task with real tool calls to its real server, and grades what that leaves behind. */
async function solve(task: Task, solution: Solution, file: string): Promise<string[]> {
	const { tools, close } = await connectTools(serverCommand(task.id, file));
	const answer = await solution(tools);

	await close();

	const state: unknown = JSON.parse(await readFile(file, "utf8"));

	return gradeRun(task, { state, answer });
}

describe("solutions", () => {
	let folder: string;

	beforeAll(async () => {
		folder = await mkdtemp(join(tmpdir(), "mcp-server-evals-"));
	});

	afterAll(async () => {
		await rm(folder, { recursive: true });
	});

	it("has one for every task", () => {
		expect(Object.keys(solutions).toSorted()).toStrictEqual(tasks.map(({ id }) => id).toSorted());
	});

	it.concurrent.each(tasks)("solves $id with the three tools", async (task) => {
		const solution = solutions[task.id];

		expect(solution).toBeDefined();
		expect(solution && (await solve(task, solution, join(folder, `careful-${task.id}.json`)))).toStrictEqual([]);
	});

	it.concurrent.each(Object.entries(careless))("fails %s without a test in the patch", async (id, solution) => {
		expect(await solve(findTask(id), solution, join(folder, `careless-${id}.json`))).not.toStrictEqual([]);
	});

	it("tries the careless way on every task where someone else edits", () => {
		const shifted = tasks.filter(({ meanwhile }) => meanwhile).map(({ id }) => id);

		expect(Object.keys(careless)).toStrictEqual(shifted);
	});
});
