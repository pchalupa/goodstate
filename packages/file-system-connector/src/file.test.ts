import { constants, mkdtemp, open, readFile, rm, writeFile, type FileHandle } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";
import { afterEach, describe, expect, it, vi } from "vitest";

import { File } from "./file";

const cleanUps: Array<() => Promise<void>> = [];

const openFile = async (content: string, flags: string | number = constants.O_RDWR | constants.O_CREAT) => {
	const directory = await mkdtemp(join(tmpdir(), "goodstate-file-"));
	const path = join(directory, "state.json");

	await writeFile(path, content);

	const handle = await open(path, flags);

	cleanUps.push(async () => {
		await handle.close();
		await rm(directory, { recursive: true });
	});

	return { handle, path };
};

const changeWrites = (
	handle: FileHandle,
	change: (
		write: FileHandle["write"],
		bytes: Buffer,
		offset: number,
		length: number,
		position: number,
	) => Promise<{ bytesWritten: number }>,
) => {
	const write = handle.write.bind(handle);

	Object.assign(handle, {
		write: (bytes: Buffer, offset: number, length: number, position: number) =>
			change(write, bytes, offset, length, position),
	});
};

describe("File", () => {
	afterEach(async () => {
		for (const cleanUp of cleanUps.splice(0)) await cleanUp();
	});

	it("reads the whole content wherever the file's position is", async () => {
		const { handle } = await openFile('{"a":"ž"}');
		const file = new File(handle);

		await handle.readFile();

		await expect(file.read()).resolves.toStrictEqual({ a: "ž" });
		await expect(file.read()).resolves.toStrictEqual({ a: "ž" });
	});

	it("reads everything when the system returns only a part at a time", async () => {
		const { handle } = await openFile('{"a":"a state 🐎"}');
		const read = handle.read.bind(handle);

		Object.assign(handle, {
			read: ({ buffer, offset = 0, position }: { buffer: Buffer; offset?: number; position: number }) =>
				read(buffer, offset, Math.min(buffer.length - offset, 4), position),
		});

		await expect(new File(handle).read()).resolves.toStrictEqual({ a: "a state 🐎" });
	});

	it("reads what's left when another program shortens the file in the middle of it", async () => {
		const { handle, path } = await openFile('{"a":"a state that gets shorter"}');
		const stat = handle.stat.bind(handle);

		vi.spyOn(handle, "stat").mockImplementationOnce(async () => {
			const stats = await stat();

			await writeFile(path, "{}");

			return stats;
		});

		await expect(new File(handle).read()).resolves.toStrictEqual({});
	});

	it("rejects with the reason as the cause when the content is JSON but not an object", async () => {
		const { handle } = await openFile("[]");

		await expect(new File(handle).read()).rejects.toMatchObject({
			name: "FileMalformedError",
			cause: expect.any(AssertionFailedError),
		});
	});

	it.each([
		["longer", { a: "žluťoučký 🐎 that is long enough" }],
		["shorter", {}],
	])("replaces the content with a %s one", async (_label, entries) => {
		const { handle, path } = await openFile('{"a":"old 🐎"}');

		await new File(handle).replace(entries);

		await expect(readFile(path, "utf8")).resolves.toBe(JSON.stringify(entries));
	});

	it("holds one whole JSON object after every step of a save", async () => {
		const { handle, path } = await openFile('{"a":"a state that gets shorter"}');
		const file = new File(handle);
		const contents: unknown[] = [];
		const look = async () => {
			contents.push(JSON.parse(await readFile(path, "utf8")));
		};
		const truncate = handle.truncate.bind(handle);

		changeWrites(handle, async (write, bytes, offset, length, position) => {
			const result = await write(bytes, offset, length, position);

			await look();

			return result;
		});
		vi.spyOn(handle, "truncate").mockImplementation(async (length) => {
			await truncate(length);
			await look();
		});
		await file.replace({ a: "new" });
		await file.replace({ a: "a state that gets longer again" });

		expect(contents).toStrictEqual([
			{ a: "new" },
			{ a: "new" },
			{ a: "new" },
			{ a: "a state that gets longer again" },
			{ a: "a state that gets longer again" },
		]);
	});

	it("rejects and keeps the old content when the disk has no room for a longer one", async () => {
		const { handle, path } = await openFile('{"a":"old"}');
		const room = 20;

		changeWrites(handle, async (write, bytes, offset, length, position) => {
			if (position >= room) throw Object.assign(new Error("No space left on device"), { code: "ENOSPC" });

			return write(bytes, offset, Math.min(length, room - position), position);
		});

		await expect(new File(handle).replace({ a: "a state that is too long" })).rejects.toMatchObject({
			code: "ENOSPC",
		});
		await expect(readFile(path, "utf8")).resolves.toBe('{"a":"old"}');
	});

	it("writes everything when the system takes only a part at a time", async () => {
		const { handle, path } = await openFile('{"a":"old"}');

		changeWrites(handle, (write, bytes, offset, length, position) =>
			write(bytes, offset, Math.min(length, 4), position),
		);
		await new File(handle).replace({ a: "a new state 🐎" });

		await expect(readFile(path, "utf8")).resolves.toBe('{"a":"a new state 🐎"}');
	});

	it.each([
		["longer", { a: "a state that is longer" }],
		["shorter", {}],
	])("replaces the content with a %s one when the system appends every write", async (_label, entries) => {
		const { handle, path } = await openFile('{"a":"old"}', "a+");

		changeWrites(handle, (write, bytes, offset, length) => write(bytes, offset, length, null));
		await new File(handle).replace(entries);

		await expect(readFile(path, "utf8")).resolves.toBe(JSON.stringify(entries));
	});

	it.each([
		["overwrites", constants.O_RDWR],
		["appends", "a+"],
	])("flushes the file after the last change to it when the system %s", async (_label, flags) => {
		const { handle, path } = await openFile('{"a":"old"}', flags);
		const flushed: string[] = [];

		if (flags === "a+") changeWrites(handle, (write, bytes, offset, length) => write(bytes, offset, length, null));

		vi.spyOn(handle, "sync").mockImplementation(async () => {
			flushed.push(await readFile(path, "utf8"));
		});
		await new File(handle).replace({ a: "new" });

		expect(flushed).toStrictEqual(['{"a":"new"}']);
	});
});
