import type { DurableObjectStorage } from "../src/durable-object-storage";

/** In-memory Durable Object storage for tests that copies every value in and out, as the real storage does. */
export class MemoryStorage implements DurableObjectStorage {
	/** Stored values keyed by root name. */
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
