import { isString } from "@goodstate/guards/is-string";
import { Time } from "@goodstate/time";

import type { Encoded } from "../codable";
import { Entity } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";

/**
 * Keeps the write with the latest {@link Time}.
 *
 * @example
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * const local = new LWWRegister("en", "language");
 * const remote = new LWWRegister("cs", "language");
 *
 * local.merge(remote);
 * local.current; // "cs", the later write
 */
export class LWWRegister<Value> extends Entity<Value, "LWWRegister"> {
	/** Timestamp of the winning write. */
	public timestamp: Time;

	#value: Value;

	/**
	 * Records the initial write.
	 *
	 * @param key Shared by all copies. Defaults to a random UUID.
	 * @param timestamp Defaults to `Time.now()`. Use `Time.epoch()` for a default that yields to later writes.
	 */
	constructor(value: Value, key?: string, timestamp: Time = Time.now()) {
		super("LWWRegister", key);

		this.#value = value;
		this.timestamp = timestamp;
	}

	/** Tag used by `Object.prototype.toString`. */
	public get [Symbol.toStringTag](): string {
		return "LWWRegister";
	}

	/** Updates the timestamp and notifies the delegate even if the value stays the same. */
	public set current(value: Value) {
		this.#value = value;
		this.timestamp = Time.now();
		this.didChange();
	}

	/** Value of the winning write. */
	public get current(): Value {
		return this.#value;
	}

	/** Copies the later write to both registers and notifies the changed register's delegate. */
	public merge(remote: LWWRegister<Value>): LWWRegister<Value> {
		if (this.timestamp.isAfter(remote.timestamp)) {
			remote.#value = this.#value;
			remote.timestamp = this.timestamp;

			remote.didChange();
		} else if (remote.timestamp.isAfter(this.timestamp)) {
			this.#value = remote.#value;
			this.timestamp = remote.timestamp;

			this.didChange();
		}

		return this;
	}

	/**
	 * Returns this register unchanged because it has no children.
	 *
	 * @example
	 * language.derive() === language; // true
	 */
	public derive(): this {
		return this;
	}

	/**
	 * Includes the write time in `metadata.timestamp`.
	 *
	 * @example
	 * socket.send(JSON.stringify(language.encode()));
	 */
	public encode(): Encoded<Value, { kind: "LWWRegister"; timestamp: string }> {
		return {
			key: this.key,
			data: this.#value,
			metadata: { kind: this.kind, timestamp: this.timestamp.toString() },
		};
	}

	/**
	 * Advances the local clock to account for the decoded write.
	 *
	 * @throws {EncodedEntityMalformedError} If `metadata.timestamp` isn't a string.
	 * @throws {TimestampMalformedError} If the timestamp string is invalid.
	 *
	 * @example
	 * const language = LWWRegister.decode(JSON.parse(text));
	 */
	public static decode(encoded: Encoded): LWWRegister<unknown> {
		const { metadata } = encoded;

		if (!("timestamp" in metadata) || !isString(metadata.timestamp)) {
			throw new EncodedEntityMalformedError("LWWRegister");
		}

		const timestamp = Time.fromTimestamp(metadata.timestamp);

		Time.receive(timestamp);

		return new LWWRegister(encoded.data, encoded.key, timestamp);
	}

	/**
	 * Checks the register kind without inspecting its value.
	 *
	 * @example
	 * if (LWWRegister.is(entity)) console.log(entity.timestamp.toString());
	 */
	public static override is(entity: unknown): entity is LWWRegister<unknown> {
		return entity instanceof LWWRegister;
	}

	/**
	 * Narrows to a register without checking its value.
	 *
	 * @throws {EntityMismatchError} If the value isn't an `LWWRegister`.
	 *
	 * @example
	 * const language = settings.get("language");
	 *
	 * LWWRegister.assert(language);
	 * language.timestamp.getTime(); // when the language was last written, in milliseconds
	 */
	public static override assert(entity: unknown): asserts entity is LWWRegister<unknown> {
		if (!LWWRegister.is(entity)) throw new EntityMismatchError("LWWRegister");
	}
}
