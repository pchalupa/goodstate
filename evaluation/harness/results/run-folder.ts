import { execFileSync } from "node:child_process";
import { join, resolve } from "node:path";

/** The repository root, two levels above this file. */
export const repositoryRoot = resolve(import.meta.dirname, "../../..");

/** Runs git in the repository root and returns its output. */
export function git(args: string[]): string {
	return execFileSync("git", args, { cwd: repositoryRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

/** Names this run's folder `<results root>/<ISO start, colons as "-">-<short commit>` once, in `EVALUATION_RUN_DIR`, which workers inherit. */
export function reserveRunFolder(): { directory: string; startedAt: string } {
	const reservedDirectory = process.env.EVALUATION_RUN_DIR;
	const reservedStart = process.env.EVALUATION_STARTED_AT;

	let reserved: { directory: string; startedAt: string };

	if (reservedDirectory && reservedStart) {
		reserved = { directory: reservedDirectory, startedAt: reservedStart };
	} else {
		const startedAt = new Date().toISOString();
		const commit = git(["rev-parse", "HEAD"]).trim().slice(0, 7);
		const resultsRoot = resolve(repositoryRoot, "evaluation", process.env.EVALUATION_RESULTS_ROOT || "results");
		const directory = join(resultsRoot, `${startedAt.replaceAll(":", "-")}-${commit}`);

		process.env.EVALUATION_RUN_DIR = directory;
		process.env.EVALUATION_STARTED_AT = startedAt;

		reserved = { directory, startedAt };
	}

	return reserved;
}

/** Renders `words` prefixed with the `EVALUATION_*` variables in effect, except the run folder bookkeeping, as assignments. */
export function describeCommand(words: string[]): string {
	const bookkeeping = new Set(["EVALUATION_RUN_DIR", "EVALUATION_STARTED_AT"]);
	const assignments = Object.entries(process.env)
		.filter(([name, value]) => name.startsWith("EVALUATION_") && !bookkeeping.has(name) && value !== undefined)
		.toSorted(([a], [b]) => a.localeCompare(b))
		.map(([name, value]) => `${name}=${value}`);

	return [...assignments, ...words].join(" ");
}
