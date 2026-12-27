import { isString } from "@goodstate/guards/is-string";
import { Time } from "@goodstate/time";

import type { Encoded } from "../codable";
import { Entity } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";

/**
 * Single value where the write with the later {@link Time} wins.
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
export class LWWRegister<Value> extends Entity<Value> {
	private value: Value;
	/** Time of the write the current value comes from. */
	public timestamp: Time;

	/**
	 * Creates a register holding `value` as written at `timestamp`.
	 *
	 * @param key Identity every replica's copy must share. A new random UUID when omitted.
	 * @param timestamp {@link Time.now} when omitted. Pass {@link Time.epoch} for a default any real write overrides.
	 */
	constructor(value: Value, key?: string, timestamp: Time = Time.now()) {
		super("LWWRegister", key);

		this.value = value;
		this.timestamp = timestamp;
	}

	/** Name `Object.prototype.toString` reports, as in `[object LWWRegister]`. */
	public get [Symbol.toStringTag](): string {
		return "LWWRegister";
	}

	/** Writes `value` stamped with {@link Time.now}, notifying the delegate even when the value is unchanged. */
	public set current(value: Value) {
		this.value = value;
		this.timestamp = Time.now();
		this.didChange();
	}

	/** Value of the winning write. */
	public get current(): Value {
		return this.value;
	}

	/** Leaves both registers with the later write, notifying the delegate of the one that changed. */
	public merge(remote: LWWRegister<Value>): LWWRegister<Value> {
		if (this.timestamp.isAfter(remote.timestamp)) {
			remote.value = this.value;
			remote.timestamp = this.timestamp;

			remote.didChange();
		} else if (remote.timestamp.isAfter(this.timestamp)) {
			this.value = remote.value;
			this.timestamp = remote.timestamp;

			this.didChange();
		}

		return this;
	}

	/**
	 * Returns this register, which has no children to replace.
	 *
	 * @example
	 * language.derive() === language; // true
	 */
	public derive(): this {
		return this;
	}

	/**
	 * Returns the value in encoded form, with the write's time in `metadata.timestamp`.
	 *
	 * @example
	 * socket.send(JSON.stringify(language.encode()));
	 */
	public encode(): Encoded<Value, { kind: string; timestamp: string }> {
		return {
			key: this.key,
			data: this.value,
			metadata: { kind: this.kind, timestamp: this.timestamp.toString() },
		};
	}

	/**
	 * Decodes a register and advances the local clock to its timestamp, so later local writes win over it.
	 *
	 * @throws {EncodedEntityMalformedError} When `metadata.timestamp` isn't a string.
	 * @throws {TimestampMalformedError} When `metadata.timestamp` isn't a valid timestamp.
	 *
	 * @example
	 * const language = LWWRegister.decode(JSON.parse(text));
	 */
	public static decode(encoded: Encoded): LWWRegister<unknown> {
		LWWRegister.assertEncoded(encoded);

		const timestamp = Time.fromTimestamp(encoded.metadata.timestamp);

		Time.receive(timestamp);

		return new LWWRegister(encoded.data, encoded.key, timestamp);
	}

	/**
	 * Checks whether `entity` is a register, whatever its value.
	 *
	 * @example
	 * if (LWWRegister.is(entity)) console.log(entity.timestamp.toString());
	 */
	public static override is(entity: unknown): entity is LWWRegister<unknown> {
		return entity instanceof LWWRegister;
	}

	/**
	 * Asserts that `entity` is a register, whatever its value.
	 *
	 * @throws {EntityMismatchError} When it isn't.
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

	private static assertEncoded(
		encoded: Encoded,
	): asserts encoded is Encoded<unknown, { kind: string; timestamp: string }> {
		const { metadata } = encoded;

		if (!("timestamp" in metadata) || !isString(metadata.timestamp)) {
			throw new EncodedEntityMalformedError("LWWRegister");
		}
	}
}
