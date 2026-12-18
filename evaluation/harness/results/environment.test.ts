import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { collectEnvironment, hashBuilds } from "./environment";

const repositoryRoot = join(import.meta.dirname, "..", "..", "..");

const createBuilds = (content = "a"): string => {
	const root = mkdtempSync(join(tmpdir(), "builds-"));

	for (const build of ["current", "next"]) {
		mkdirSync(join(root, build, "assets"), { recursive: true });
		writeFileSync(join(root, build, "index.html"), `${build}${content}`);
		writeFileSync(join(root, build, "assets", "app.js"), content);
	}

	return root;
};

const options = (git: (args: string[]) => string) => ({
	git,
	repositoryRoot,
	buildsRoot: createBuilds(),
	command: "pnpm evaluate",
	chromium: "1.0",
	playwright: "1.0",
});

const fakeGit =
	(status: string, tag: string | null, branch = "main") =>
	(args: string[]): string => {
		const command = args.join(" ");
		let output: string;

		if (command === "rev-parse HEAD") {
			output = "abc123";
		} else if (command === "status --porcelain -- . :(exclude)evaluation/results") {
			output = status;
		} else if (command === "branch --show-current") {
			output = branch;
		} else if (command === "describe --exact-match --tags") {
			if (tag === null) throw new Error("no tag");

			output = tag;
		} else {
			throw new Error(`unexpected git ${command}`);
		}

		return output;
	};

describe("collectEnvironment", () => {
	it("reads branch, tag, clean flag and commit from git", () => {
		const environment = collectEnvironment(options(fakeGit("", "v12.0.0")));

		expect(environment).toMatchObject({ commit: "abc123", branch: "main", clean: true, tag: "v12.0.0" });
	});

	it("has no branch on a detached HEAD", () => {
		expect(collectEnvironment(options(fakeGit("", null, ""))).branch).toBeNull();
	});

	it("has no tag when describe fails", () => {
		expect(collectEnvironment(options(fakeGit("", null))).tag).toBeNull();
	});

	it("is dirty with uncommitted changes", () => {
		expect(collectEnvironment(options(fakeGit(" M file", null))).clean).toBe(false);
	});

	it("lists every @goodstate package version", () => {
		const { packages } = collectEnvironment(options(fakeGit("", null)));

		expect(packages["@goodstate/store"]).toMatch(/^\d+\.\d+\.\d+/);
	});

	it("excludes the results folder from the clean check", () => {
		const commands: string[] = [];

		collectEnvironment(
			options((args) => {
				commands.push(args.join(" "));

				return fakeGit("", null)(args);
			}),
		);
		expect(commands).toContain("status --porcelain -- . :(exclude)evaluation/results");
	});

	it("records a stable hash of the served builds", () => {
		const first = collectEnvironment(options(fakeGit("", null))).buildsSha256;

		expect(first).toMatch(/^[0-9a-f]{64}$/);
		expect(hashBuilds(createBuilds())).toBe(first);
	});

	it("records no builds hash for a run that serves none", () => {
		expect(collectEnvironment({ ...options(fakeGit("", null)), buildsRoot: null }).buildsSha256).toBeNull();
	});

	it("changes the builds hash when a bundle changes", () => {
		expect(hashBuilds(createBuilds("b"))).not.toBe(hashBuilds(createBuilds("a")));
	});

	it("rejects a missing build", () => {
		expect(() => hashBuilds(mkdtempSync(join(tmpdir(), "builds-")))).toThrow(/ENOENT|holds no build/);
	});

	describe("with a temporary repository", () => {
		const createRoot = () => {
			const root = mkdtempSync(join(tmpdir(), "environment-"));

			writeFileSync(join(root, "pnpm-lock.yaml"), "lock");
			mkdirSync(join(root, "packages", "y"), { recursive: true });

			return root;
		};

		it("skips a package directory without package.json", () => {
			expect(
				collectEnvironment({ ...options(fakeGit("", null)), repositoryRoot: createRoot() }).packages,
			).toStrictEqual({});
		});

		it("throws on a malformed package.json", () => {
			const root = createRoot();

			mkdirSync(join(root, "packages", "x"));
			writeFileSync(join(root, "packages", "x", "package.json"), "{ not json");
			expect(() => collectEnvironment({ ...options(fakeGit("", null)), repositoryRoot: root })).toThrow(/JSON/);
		});
	});
});
