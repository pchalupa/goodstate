import { MemoryStorage } from "@goodstate/durable-object-connector/tests/memory-storage";
import { Store } from "@goodstate/store";
import { schema } from "example-schema";
import { afterEach, describe, expect, it, vi } from "vitest";

import worker, { StoreObject, type Env } from "./worker.js";

const url = "http://localhost/sync";

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const encodedLanguage = (language: "en" | "cs") => {
	const source = new Store(schema);

	source.mutate((draft) => {
		draft.language = language;
	});

	return { language: source.encode().data.language };
};

const push = (object: StoreObject, entries: unknown) =>
	object.fetch(
		new Request(url, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(entries),
		}),
	);

const firstEvent = async (response: Response) => {
	const reader = response.body?.pipeThrough(new TextDecoderStream()).getReader();

	if (!reader) throw new Error("The response has no body.");

	let text = "";

	try {
		while (!text.includes("\n\n")) {
			const { done, value } = await reader.read();

			if (done) throw new Error("The stream ended before its first event.");

			text += value;
		}
	} finally {
		await reader.cancel();
	}

	const fields = new Map<string, string>();

	for (const line of text.slice(0, text.indexOf("\n\n")).split("\n")) {
		const separator = line.indexOf(": ");

		if (separator > 0) fields.set(line.slice(0, separator), line.slice(separator + 2));
	}

	return {
		event: fields.get("event") ?? "message",
		data: JSON.parse(fields.get("data") ?? "null"),
	};
};

describe("StoreObject", () => {
	afterEach(() => {
		vi.restoreAllMocks();
	});

	it("serves a push to an object that starts later from the same storage", async () => {
		const storage = new MemoryStorage();
		const pushed = encodedLanguage("cs");
		const response = await push(new StoreObject({ storage }), pushed);

		expect(response.status).toBe(204);
		await settle();

		expect(await firstEvent(await new StoreObject({ storage }).fetch(new Request(url)))).toStrictEqual({
			event: "entries",
			data: expect.objectContaining(pushed),
		});
	});

	it("stores each pushed root under its own key", async () => {
		const storage = new MemoryStorage();
		const pushed = encodedLanguage("cs");

		await push(new StoreObject({ storage }), pushed);

		expect(storage.entries.get("language")).toStrictEqual(pushed.language);
	});

	it("answers a push with 503 when the storage can't write it", async () => {
		const storage = new MemoryStorage();
		const error = vi.spyOn(console, "error").mockReturnValue(undefined);
		const object = new StoreObject({ storage });

		await firstEvent(await object.fetch(new Request(url)));
		await settle();
		vi.spyOn(storage, "put").mockRejectedValueOnce(new Error("The storage is unavailable."));

		const response = await push(object, encodedLanguage("cs"));

		expect(response.status).toBe(503);
		expect(error).toHaveBeenCalledExactlyOnceWith(
			"Durable Object storage failed",
			new Error("The storage is unavailable."),
		);
		expect((await push(object, encodedLanguage("cs"))).status).toBe(204);
	});

	it("answers a request with an error while the stored state can't load", async () => {
		const storage = new MemoryStorage();
		const error = vi.spyOn(console, "error").mockReturnValue(undefined);

		vi.spyOn(storage, "get").mockRejectedValueOnce(new Error("The storage is unavailable."));

		const response = await new StoreObject({ storage }).fetch(new Request(url));

		expect(response.status).toBe(500);
		expect(error).toHaveBeenCalledWith("Durable Object storage failed", expect.any(Error));
	});
});

describe("worker", () => {
	it("sends every request to the one store object", async () => {
		const fetch = vi.fn(async () => new Response(null, { status: 204 }));
		const getByName = vi.fn(() => ({ fetch }));
		const env: Env = { STORE: { getByName } };
		const request = new Request(url);

		const response = await worker.fetch(request, env);

		expect(response.status).toBe(204);
		expect(getByName).toHaveBeenCalledExactlyOnceWith("goodstate-example");
		expect(fetch).toHaveBeenCalledExactlyOnceWith(request);
	});
});
