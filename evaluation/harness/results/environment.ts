import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { arch, cpus, platform, release } from "node:os";
import { join } from "node:path";

import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { RunEnvironment } from "./records";

interface EnvironmentOptions {
	git: (args: string[]) => string;
	repositoryRoot: string;
	/** Folder of the served builds, or `null` for a run that serves none. */
	buildsRoot: string | null;
	command: string;
	chromium: string;
	playwright: string;
}

/** Lists every file under a folder as a slash-separated path relative to it, sorted. */
function listFiles(root: string, folder = ""): string[] {
	const files: string[] = [];

	for (const entry of readdirSync(join(root, folder), { withFileTypes: true })) {
		let path = entry.name;

		if (folder.length > 0) path = `${folder}/${entry.name}`;

		if (entry.isDirectory()) files.push(...listFiles(root, path));
		else files.push(path);
	}

	return files.toSorted();
}

/** Hashes the path and content of every file of the served builds `current` and `next`. */
export function hashBuilds(buildsRoot: string): string {
	const hash = createHash("sha256");

	for (const build of ["current", "next"]) {
		const root = join(buildsRoot, build);
		const files = listFiles(root);

		if (files.length === 0) throw new Error(`${root} holds no build; run pnpm build:apps`);

		for (const file of files) {
			hash.update(`${build}/${file}\0`);
			hash.update(readFileSync(join(root, file)));
			hash.update("\0");
		}
	}

	return hash.digest("hex");
}

/** Collects commit, branch, tag, cleanliness, package versions and machine details for a run. */
export function collectEnvironment(options: EnvironmentOptions): RunEnvironment {
	const { git, repositoryRoot } = options;
	const startedAt = new Date().toISOString();
	const commit = git(["rev-parse", "HEAD"]).trim();
	let buildsSha256: string | null = null;

	if (isString(options.buildsRoot)) buildsSha256 = hashBuilds(options.buildsRoot);

	const lockfile = readFileSync(join(repositoryRoot, "pnpm-lock.yaml"));
	const packages: Record<string, string> = {};
	const packagesRoot = join(repositoryRoot, "packages");
	let tag: string | null;

	for (const entry of readdirSync(packagesRoot, { withFileTypes: true })) {
		if (entry.isDirectory()) {
			let manifest: unknown;

			try {
				manifest = JSON.parse(readFileSync(join(packagesRoot, entry.name, "package.json"), "utf8"));
			} catch (error) {
				if (error instanceof Error && "code" in error && error.code === "ENOENT") {
					manifest = undefined;
				} else {
					throw error;
				}
			}

			if (
				isObject(manifest) &&
				isString(manifest.name) &&
				manifest.name.startsWith("@goodstate/") &&
				isString(manifest.version)
			) {
				packages[manifest.name] = manifest.version;
			}
		}
	}

	try {
		tag = git(["describe", "--exact-match", "--tags"]).trim() || null;
	} catch {
		tag = null;
	}

	return {
		runId: `${startedAt.replaceAll(":", "-")}-${commit.slice(0, 7)}`,
		startedAt,
		endedAt: null,
		commit,
		branch: git(["branch", "--show-current"]).trim() || null,
		clean: git(["status", "--porcelain", "--", ".", ":(exclude)evaluation/results"]).trim() === "",
		tag,
		packages,
		sources: "workspace",
		lockfileSha256: createHash("sha256").update(lockfile).digest("hex"),
		buildsSha256,
		command: options.command,
		chromium: options.chromium,
		playwright: options.playwright,
		node: process.version,
		os: `${platform()} ${release()} ${arch()}`,
		cpu: cpus()[0]?.model ?? "unknown",
		profiles: [],
		seeds: [],
	};
}
