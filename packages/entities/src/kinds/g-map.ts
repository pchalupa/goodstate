import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";

import type { Decoder, Encoded } from "../codable";
import { Entity } from "../entity";
import { EncodedEntityMalformedError } from "../errors/encoded-entity-malformed-error";
import { EntityMismatchError } from "../errors/entity-mismatch-error";

/**
 * Grow-only map that merges child entities by field name.
 *
 * @example
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * const user = new GMap({ name: new LWWRegister("Ada") });
 * user.current.name.set(() => "Ada Lovelace");
 * user.current.name.current; // "Ada Lovelace"
 */
export class GMap<Fields extends Record<string, Entity>> extends Entity<Fields, "GMap"> {
	#fields: Fields;

	/**
	 * Shallow-copies and freezes the field map.
	 *
	 * @param key Shared by all copies. Defaults to a random UUID.
	 */
	constructor(fields: Fields, key?: string) {
		super("GMap", key);

		const copy = { ...fields };

		Object.freeze(copy);
		this.#fields = copy;
	}

	/** Tag used by `Object.prototype.toString`. */
	public get [Symbol.toStringTag](): string {
		return "GMap";
	}

	/** Frozen field map with live child entities. */
	public get current(): Fields {
		return this.#fields;
	}

	/** Replaces only the supplied fields. */
	public set current(fields: Fields) {
		const next = { ...this.#fields, ...fields };

		Object.freeze(next);
		this.#fields = next;
		this.didChange();
	}

	/** Returns `undefined` for missing or inherited fields. */
	public get(name: string): Entity | undefined {
		if (Object.hasOwn(this.#fields, name)) return this.#fields[name];
	}

	/** Merges matching kinds and adopts new fields by reference. Existing fields win on kind conflicts. */
	public merge(remote: GMap<Fields>): this {
		let next: Fields | undefined;

		for (const name in remote.#fields) {
			const remoteField = remote.#fields[name];
			const localField = this.get(name);

			if (!localField) {
				if (!next) next = { ...this.#fields };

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
			this.#fields = next;
			this.didChange();
		}

		return this;
	}

	/**
	 * Transforms fields and omits any for which `transform` returns `undefined`.
	 *
	 * @example
	 * const shared = settings.derive((field, name) => {
	 * 	if (name !== "token") return field;
	 * });
	 */
	public derive(transform: (field: Entity, name: string) => Entity | undefined): GMap<Record<string, Entity>> {
		const fields: Record<string, Entity> = {};

		for (const name in this.#fields) {
			const field = transform(this.#fields[name], name);

			if (field) {
				Object.defineProperty(fields, name, { value: field, enumerable: true, writable: true, configurable: true });
			}
		}

		return new GMap(fields, this.key);
	}

	/**
	 * Encodes each field under its name.
	 *
	 * @example
	 * localStorage.setItem("settings", JSON.stringify(settings.encode()));
	 */
	public encode(): Encoded<Record<string, Encoded>, { kind: "GMap" }> {
		const data: Record<string, Encoded> = {};

		for (const key in this.#fields) {
			Object.defineProperty(data, key, {
				value: this.#fields[key].encode(),
				enumerable: true,
				writable: true,
				configurable: true,
			});
		}

		return { key: this.key, data, metadata: { kind: this.kind } };
	}

	/**
	 * Rebuilds the map using `decoder` for each field.
	 *
	 * @throws {EncodedEntityMalformedError} If `encoded.data` isn't a field map.
	 *
	 * @example
	 * const settings = GMap.decode(JSON.parse(text), new Codec());
	 */
	public static decode(encoded: Encoded, decoder: Decoder): GMap<Record<string, Entity>> {
		const { data } = encoded;

		if (!isObject(data) || isArray(data)) {
			throw new EncodedEntityMalformedError("GMap");
		}

		const fields: Record<string, Entity> = {};

		for (const key in data) {
			Object.defineProperty(fields, key, {
				value: decoder.decode(data[key]),
				enumerable: true,
				writable: true,
				configurable: true,
			});
		}

		return new GMap(fields, encoded.key);
	}

	/**
	 * Checks the map kind without inspecting its fields.
	 *
	 * @example
	 * if (GMap.is(entity)) console.log(Object.keys(entity.current));
	 */
	public static override is(entity: unknown): entity is GMap<Record<string, Entity>> {
		return entity instanceof GMap;
	}

	/**
	 * Narrows to a map without checking individual fields.
	 *
	 * @throws {EntityMismatchError} If the value isn't a `GMap`.
	 *
	 * @example
	 * const remote = new Codec().decode(JSON.parse(message));
	 * GMap.assert(remote);
	 * settings.merge(remote);
	 */
	public static override assert(entity: unknown): asserts entity is GMap<Record<string, Entity>> {
		if (!GMap.is(entity)) throw new EntityMismatchError("GMap");
	}
}
