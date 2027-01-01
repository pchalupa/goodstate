import type { DurableObjectStorage } from "../src/durable-object-storage";

/**
 * In-memory test storage that clones values on both reads and writes.
 *
 * @example
 * import { MemoryStorage } from "@goodstate/durable-object-connector/tests/memory-storage";
 *
 * const storage = new MemoryStorage();
 * const tags = ["work"];
 * await storage.put({ tags });
 * tags.push("home");
 * (await storage.get(["tags"])).get("tags"); // ["work"]
 */
export class MemoryStorage implements DurableObjectStorage {
	/** Stored copies keyed by root name. */
	public readonly entries: Map<string, unknown> = new Map();

	public async get(keys: string[]): Promise<Map<string, unknown>> {
		const found = new Map<string, unknown>();

		for (const key of keys) {
			if (this.entries.has(key)) found.set(key, structuredClone(this.entries.get(key)));
		}

		return found;
	}

	public async put(entries: Record<string, unknown>): Promise<void> {
		for (const [key, value] of Object.entries(entries)) this.entries.set(key, structuredClone(value));
	}
}
