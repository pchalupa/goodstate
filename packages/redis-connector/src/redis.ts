import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import type { Delegatable } from "@goodstate/observable";
import type { Entries } from "@goodstate/sync-engine/connector";

import { RedisMessageError } from "./errors/redis-message-error";
import { RedisReplyError } from "./errors/redis-reply-error";
import type { RedisClient, RedisSubscription } from "./redis-client";

export interface RedisDelegate {
	/** Includes this instance's own messages. */
	redisDidReceive(entries: Record<string, unknown>): void;
	redisDidFailToRead(error: unknown): void;
	redisDidDisconnect(error: Error): void;
}

export class Redis implements Delegatable<RedisDelegate> {
	public delegate?: RedisDelegate;

	readonly #client: RedisClient;
	readonly #key: string;
	#subscription?: RedisSubscription;

	constructor(client: RedisClient, key: string) {
		this.#client = client;
		this.#key = key;
	}

	/** Failures before confirmation reject the call. Later failures signal a disconnect. */
	public subscribe(signal: AbortSignal): Promise<void> {
		return new Promise((resolve, reject) => {
			const subscription = this.#client.subscribe(this.#key);
			let subscribed = false;

			this.#subscription = subscription;

			subscription.on("subscribe", () => {
				subscribed = true;
				resolve();
			});
			subscription.on("message", ({ message }) => {
				if (this.#subscription === subscription) this.#receive(message);
			});
			subscription.on("error", (error) => {
				if (this.#subscription !== subscription) return;

				if (subscribed) this.delegate?.redisDidDisconnect(error);
				else reject(error);
			});
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });
		});
	}

	public async get(roots: readonly string[]): Promise<Record<string, unknown>> {
		const reply = await this.#client.hgetall(this.#key);
		const entries: Record<string, unknown> = {};

		if (reply === null) return entries;

		if (!isArray(reply)) throw new RedisReplyError(this.#key);

		for (let index = 0; index < reply.length; index += 2) {
			const field = reply[index];
			const value = reply[index + 1];

			if (typeof field !== "string" || typeof value !== "string") throw new RedisReplyError(this.#key);

			if (roots.includes(field)) entries[field] = JSON.parse(value);
		}

		return entries;
	}

	public async set(entries: Entries): Promise<void> {
		const fields: Record<string, string> = {};

		for (const [root, entry] of Object.entries(entries)) fields[root] = JSON.stringify(entry);

		if (Object.keys(fields).length) await this.#client.hset(this.#key, fields);
	}

	public async publish(entries: Entries): Promise<void> {
		await this.#client.publish(this.#key, JSON.stringify(entries));
	}

	/** Ignore late events while unsubscribe is pending. */
	public async close(): Promise<void> {
		const subscription = this.#subscription;

		this.#subscription = undefined;

		await subscription?.unsubscribe();
	}

	#receive(message: unknown): void {
		let entries = message;

		if (typeof message === "string") {
			try {
				entries = JSON.parse(message);
			} catch (error) {
				this.delegate?.redisDidFailToRead(error);

				return;
			}
		}

		if (isPlainObject(entries)) this.delegate?.redisDidReceive(entries);
		else this.delegate?.redisDidFailToRead(new RedisMessageError(this.#key));
	}
}
