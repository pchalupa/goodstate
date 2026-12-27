import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { collectEnvironment, hashBuilds } from "./environment";

const repositoryRoot = join(import.meta.dirname, "..", "..", "..");

const createBuilds = (bundle = "a"): string => {
	const root = mkdtempSync(join(tmpdir(), "builds-"));

	for (const build of ["current", "next"]) {
		mkdirSync(join(root, build, "assets"), { recursive: true });
		writeFileSync(join(root, build, "index.html"), build);
		writeFileSync(join(root, build, "assets", "app.js"), bundle);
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
			output = "abc123def456\n";
		} else if (command === "status --porcelain -- . :(exclude)evaluation/results") {
			output = status;
		} else if (command === "branch --show-current") {
			output = `${branch}\n`;
		} else if (command === "describe --exact-match --tags") {
			if (tag === null) throw new Error("no tag");

			output = `${tag}\n`;
		} else {
			throw new Error(`unexpected git ${command}`);
		}

		return output;
	};

describe("collectEnvironment", () => {
	it("reads branch, tag, clean flag and commit from git, and names the run after its start and short commit", () => {
		const environment = collectEnvironment(options(fakeGit("", "v12.0.0")));

		expect(environment).toMatchObject({ commit: "abc123def456", branch: "main", clean: true, tag: "v12.0.0" });
		expect(environment.runId).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}\.\d{3}Z-abc123d$/);
	});

	it("has no branch on a detached HEAD", () => {
		expect(collectEnvironment(options(fakeGit("", null, ""))).branch).toBeNull();
	});

	it("has no tag when describe fails", () => {
		expect(collectEnvironment(options(fakeGit("", null))).tag).toBeNull();
	});

	it("is dirty with uncommitted changes", () => {
		expect(collectEnvironment(options(fakeGit(" M file\n", null))).clean).toBe(false);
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

	it("rejects a build folder that holds no files", () => {
		const root = mkdtempSync(join(tmpdir(), "builds-"));

		mkdirSync(join(root, "current"));
		mkdirSync(join(root, "next"));

		expect(() => hashBuilds(root)).toThrow("holds no build");
	});

	describe("with a temporary repository", () => {
		const createRoot = () => {
			const root = mkdtempSync(join(tmpdir(), "environment-"));

			writeFileSync(join(root, "pnpm-lock.yaml"), "lock");
			mkdirSync(join(root, "packages", "y"), { recursive: true });
			writeFileSync(join(root, "packages", "notes.txt"), "");

			return root;
		};
		const addPackage = (root: string, folder: string, manifest: string) => {
			mkdirSync(join(root, "packages", folder));
			writeFileSync(join(root, "packages", folder, "package.json"), manifest);
		};

		it("lists the version of every @goodstate package, skipping other packages, files and folders without package.json", () => {
			const root = createRoot();

			addPackage(root, "store", JSON.stringify({ name: "@goodstate/store", version: "1.2.3" }));
			addPackage(root, "other", JSON.stringify({ name: "other", version: "4.5.6" }));

			expect(collectEnvironment({ ...options(fakeGit("", null)), repositoryRoot: root }).packages).toStrictEqual({
				"@goodstate/store": "1.2.3",
			});
		});

		it("throws on a malformed package.json", () => {
			const root = createRoot();

			addPackage(root, "x", "{ not json");
			expect(() => collectEnvironment({ ...options(fakeGit("", null)), repositoryRoot: root })).toThrow(/JSON/);
		});
	});
});
