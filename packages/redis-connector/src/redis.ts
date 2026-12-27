import { isArray } from "@goodstate/guards/is-array";
import { isPlainObject } from "@goodstate/guards/is-plain-object";
import type { Delegatable } from "@goodstate/observable";
import type { Entries } from "@goodstate/sync-engine/connector";

import { RedisMessageError } from "./errors/redis-message-error";
import { RedisReplyError } from "./errors/redis-reply-error";
import type { RedisClient, RedisSubscription } from "./redis-client";

/** Receiver of what a {@link Redis} channel subscription delivers. */
export interface RedisDelegate {
	/** Reports the entries of a message published on the channel, this instance's own included. */
	redisDidReceive(entries: Record<string, unknown>): void;
	/** Reports a published message that isn't a JSON object of entries. */
	redisDidFailToRead(error: unknown): void;
	/** Reports that the subscription failed after Redis confirmed it. */
	redisDidDisconnect(error: Error): void;
}

/** Promise-based wrapper around one Redis hash and the pub/sub channel of the same name. */
export class Redis implements Delegatable<RedisDelegate> {
	public delegate?: RedisDelegate;
	private readonly client: RedisClient;
	private readonly key: string;
	private subscription?: RedisSubscription;

	constructor(client: RedisClient, key: string) {
		this.client = client;
		this.key = key;
	}

	/** Resolves once Redis confirms the subscription, and reports a failure after that as a disconnect. */
	public subscribe(signal: AbortSignal): Promise<void> {
		return new Promise((resolve, reject) => {
			const subscription = this.client.subscribe(this.key);
			let subscribed = false;

			this.subscription = subscription;

			subscription.on("subscribe", () => {
				subscribed = true;
				resolve();
			});
			subscription.on("message", ({ message }) => {
				if (this.subscription === subscription) this.receive(message);
			});
			subscription.on("error", (error) => {
				if (this.subscription !== subscription) return;

				if (subscribed) this.delegate?.redisDidDisconnect(error);
				else reject(error);
			});
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });
		});
	}

	/** Reads each root's entry with one `HGETALL`, leaving out roots with nothing stored. */
	public async get(roots: readonly string[]): Promise<Record<string, unknown>> {
		const reply = await this.client.hgetall(this.key);
		const entries: Record<string, unknown> = {};

		if (reply === null) return entries;

		if (!isArray(reply)) throw new RedisReplyError(this.key);

		for (let index = 0; index < reply.length; index += 2) {
			const field = reply[index];
			const value = reply[index + 1];

			if (typeof field !== "string" || typeof value !== "string") throw new RedisReplyError(this.key);

			if (roots.includes(field)) entries[field] = JSON.parse(value);
		}

		return entries;
	}

	/** Stores each entry as JSON under its root in one `HSET`. */
	public async set(entries: Entries): Promise<void> {
		const fields: Record<string, string> = {};

		for (const [root, entry] of Object.entries(entries)) fields[root] = JSON.stringify(entry);

		if (Object.keys(fields).length) await this.client.hset(this.key, fields);
	}

	/** Publishes the entries as one JSON message on the channel. */
	public async publish(entries: Entries): Promise<void> {
		await this.client.publish(this.key, JSON.stringify(entries));
	}

	/** Unsubscribes and ignores whatever the subscription reports after that. */
	public async close(): Promise<void> {
		const subscription = this.subscription;

		this.subscription = undefined;

		await subscription?.unsubscribe();
	}

	/** Reads a message that arrives as JSON, or already parsed when the client deserializes it. */
	private receive(message: unknown): void {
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
		else this.delegate?.redisDidFailToRead(new RedisMessageError(this.key));
	}
}
