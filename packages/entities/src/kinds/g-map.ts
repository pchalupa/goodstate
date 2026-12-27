import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";

import type { Decoder, Encoded } from "../codable";
import { Entity, type EntityDelegate } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";

/**
 * Grow-only map of named child entities: merging keeps every field from both sides and merges same-named fields.
 *
 * @example
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * const user = new GMap({ name: new LWWRegister("Ada"), age: new LWWRegister(36) });
 *
 * user.get("name")?.set(() => "Ada Lovelace");
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 *
 * const remote = new Codec().decode(JSON.parse(message));
 *
 * GMap.assert(remote);
 * settings.merge(remote);
 */
export class GMap<Fields extends Record<string, Entity>> extends Entity<Fields> implements EntityDelegate {
	private fields: Fields;

	/**
	 * Creates a map of `fields`, copying the object and becoming each field's delegate.
	 *
	 * @param key Identity every replica's copy must share. A new random UUID when omitted.
	 */
	constructor(fields: Fields, key?: string) {
		super("GMap", key);

		const copy = { ...fields };

		Object.freeze(copy);
		this.fields = copy;

		for (const name in copy) {
			copy[name].delegate = this;
		}
	}

	/** Reports a field's change to this map's delegate, with the field as `child`. */
	public entityDidChange(child: Entity): void {
		this.didChange(child);
	}

	/** Name `Object.prototype.toString` reports, as in `[object GMap]`. */
	public get [Symbol.toStringTag](): string {
		return "GMap";
	}

	/** Fields by name, as a frozen object. */
	public get current(): Fields {
		return this.fields;
	}

	/** Puts `fields` in place of the same-named fields, keeping the others and detaching the replaced ones. */
	public set current(fields: Fields) {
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

	/** Returns the field named `name`, or `undefined` when the map has none. */
	public get(name: string): Entity | undefined {
		if (Object.hasOwn(this.fields, name)) return this.fields[name];
	}

	/**
	 * Merges same-named fields of the same kind and adopts the fields only `remote` has.
	 *
	 * The adopted fields move into this map and report their changes to it from then on.
	 */
	public merge(remote: GMap<Fields>): this {
		let next: Fields | undefined;

		for (const name in remote.fields) {
			const remoteField = remote.fields[name];
			const localField = this.get(name);

			if (!localField) {
				if (!next) next = { ...this.fields };

				remoteField.delegate = this;

				Object.defineProperty(next, name, {
					value: remoteField,
					enumerable: true,
					writable: true,
					configurable: true,
				});
			} else if (localField !== remoteField && localField.kind === remoteField.kind) {
				localField.merge(remoteField);
			}
		}

		if (next) {
			Object.freeze(next);
			this.fields = next;
			this.didChange();
		}

		return this;
	}

	/**
	 * Returns a copy with each field replaced by `transform`'s result, leaving out fields it returns `undefined` for.
	 *
	 * The fields it keeps report their changes to the copy from then on.
	 *
	 * @example
	 * const shared = settings.derive((field, name) => {
	 * 	if (name !== "token") return field;
	 * });
	 */
	public derive(transform: (field: Entity, name: string) => Entity | undefined): GMap<Record<string, Entity>> {
		const fields: Record<string, Entity> = {};

		for (const name in this.fields) {
			const field = transform(this.fields[name], name);

			if (field) {
				Object.defineProperty(fields, name, { value: field, enumerable: true, writable: true, configurable: true });
			}
		}

		return new GMap(fields, this.key);
	}

	/**
	 * Returns the map in encoded form, each field encoded under its name.
	 *
	 * @example
	 * localStorage.setItem("settings", JSON.stringify(settings.encode()));
	 */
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

	/**
	 * Decodes a map from its encoded form, decoding each field with `decoder`.
	 *
	 * @throws {EncodedEntityMalformedError} When `encoded.data` isn't an object of encoded fields.
	 *
	 * @example
	 * const settings = GMap.decode(JSON.parse(text), new Codec());
	 */
	public static decode(encoded: Encoded, decoder: Decoder): GMap<Record<string, Entity>> {
		GMap.assertEncoded(encoded);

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

		return new GMap(fields, encoded.key);
	}

	/**
	 * Checks whether `entity` is a map, whatever its fields.
	 *
	 * @example
	 * if (GMap.is(entity)) console.log(Object.keys(entity.current));
	 */
	public static override is(entity: unknown): entity is GMap<Record<string, Entity>> {
		return entity instanceof GMap;
	}

	/**
	 * Asserts that `entity` is a map, whatever its fields.
	 *
	 * @throws {EntityMismatchError} When it isn't.
	 */
	public static override assert(entity: unknown): asserts entity is GMap<Record<string, Entity>> {
		if (!GMap.is(entity)) throw new EntityMismatchError("GMap");
	}

	private static assertEncoded(encoded: Encoded): asserts encoded is Encoded<Record<string, unknown>> {
		const { data } = encoded;

		if (!isObject(data) || isArray(data)) {
			throw new EncodedEntityMalformedError("GMap");
		}
	}
}
