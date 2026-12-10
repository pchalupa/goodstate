import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";

import type { Decoder, Encoded } from "../codable";
import { Entity, type EntityDelegate } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";

/**
 * Map of named child entities. Each field merges with the remote field of the same name.
 *
 * @example
 * const user = new LWWMap({ name: new LWWRegister("Ada"), age: new LWWRegister(36) });
 *
 * user.get("name")?.set(() => "Ada Lovelace");
 */
export class LWWMap<Fields extends Record<string, Entity>> extends Entity<Fields> implements EntityDelegate {
	private fields: Fields;

	constructor(fields: Fields, key?: string) {
		super("LWWMap", key);

		const copy = { ...fields };

		Object.freeze(copy);
		this.fields = copy;

		for (const name in copy) {
			copy[name].delegate = this;
		}
	}

	public entityDidChange(child: Entity): void {
		this.didChange(child);
	}

	public get [Symbol.toStringTag](): string {
		return "LWWMap";
	}

	/** Fields by name, as a frozen object. */
	public get current(): Fields {
		return this.fields;
	}

	public set current(fields: Fields) {
		if (this.holds(fields)) return;

		for (const key in fields) {
			const previous = this.get(key);

			if (previous) previous.delegate = undefined;

			fields[key].delegate = this;
		}

		const next = { ...this.fields, ...fields };

		Object.freeze(next);
		this.fields = next;
		this.didChange();
	}

	/** Whether every field in `fields` is already the field under its name */
	public holds(fields: Partial<Fields>): boolean {
		return Object.keys(fields).every((name) => this.get(name) === fields[name]);
	}

	public get(name: string): Entity | undefined {
		return Object.hasOwn(this.fields, name) ? this.fields[name] : undefined;
	}

	/** Merges fields by name. Fields only in `remote` are ignored. */
	public merge(remote: LWWMap<Fields>): this {
		for (const key in this.fields) {
			const localField = this.fields[key];
			const remoteField = Object.hasOwn(remote.fields, key) ? remote.fields[key] : undefined;

			if (remoteField) localField.merge(remoteField);
		}

		return this;
	}

	/** Returns a copy with each field replaced by `transform`'s result, leaving out fields it returns `undefined` for */
	public derive(transform: (field: Entity, name: string) => Entity | undefined): LWWMap<Record<string, Entity>> {
		const fields: Record<string, Entity> = {};

		for (const name in this.fields) {
			const field = transform(this.fields[name], name);

			if (field) {
				Object.defineProperty(fields, name, { value: field, enumerable: true, writable: true, configurable: true });
			}
		}

		return new LWWMap(fields, this.key);
	}

	public encode(): Encoded<Record<string, Encoded>, { kind: string }> {
		const data: Record<string, Encoded> = {};

		for (const key in this.fields) {
			Object.defineProperty(data, key, {
				value: this.fields[key].encode(),
				enumerable: true,
				writable: true,
				configurable: true,
			});
		}

		return { key: this.key, data, metadata: { kind: this.kind } };
	}

	public static decode(encoded: Encoded, decoder: Decoder): LWWMap<Record<string, Entity>> {
		LWWMap.assertEncoded(encoded);

		const fields: Record<string, Entity> = {};

		for (const key in encoded.data) {
			const value = encoded.data[key];

			Object.defineProperty(fields, key, {
				value: decoder.decode(value),
				enumerable: true,
				writable: true,
				configurable: true,
			});
		}

		return new LWWMap(fields, encoded.key);
	}

	public static override is(entity: unknown): entity is LWWMap<Record<string, Entity>> {
		return entity instanceof LWWMap;
	}

	public static override assert(entity: unknown): asserts entity is LWWMap<Record<string, Entity>> {
		if (!LWWMap.is(entity)) throw new EntityMismatchError("LWWMap");
	}

	private static assertEncoded(encoded: Encoded): asserts encoded is Encoded<Record<string, unknown>> {
		const { data } = encoded;

		if (!isObject(data) || isArray(data)) {
			throw new EncodedEntityMalformedError("LWWMap");
		}
	}
}
