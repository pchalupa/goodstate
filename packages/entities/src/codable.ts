import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { Entity } from "./entity";
import { EncodedEntityMalformedError } from "./errors/encoded-entity-malformed-error";

/**
 * Encoded form of an entity, as stored and sent between replicas.
 *
 * @example
 * import type { Encoded } from "@goodstate/entities/codable";
 *
 * const language: Encoded<string, { kind: string; timestamp: string }> = {
 * 	key: "language",
 * 	data: "en",
 * 	metadata: {
 * 		kind: "LWWRegister",
 * 		timestamp: "2024-11-10T12:39:10.776Z+00002+9f1d0b07-7a3c-4d1e-9f52-6c2a4e8b1d30",
 * 	},
 * };
 */
export interface Encoded<Data = unknown, Metadata extends { kind: string } = { kind: string }> {
	/** Identity shared by every replica's copy of the entity. */
	key: string;
	/** Payload of the entity's kind, such as a register's value or a map's encoded fields. */
	data: Data;
	/** Entity kind in `kind`, plus what that kind needs to merge, such as a register's write time. */
	metadata: Metadata;
}

/**
 * Value that encodes itself for storage and other replicas, as every entity does.
 *
 * @example
 * import type { Encodable } from "@goodstate/entities/codable";
 *
 * function save(name: string, value: Encodable): void {
 * 	localStorage.setItem(name, JSON.stringify(value.encode()));
 * }
 */
export interface Encodable {
	/** Returns this value with its children in encoded form. */
	encode(): Encoded;
}

/**
 * Entity decoder that maps and lists hand their encoded children to, such as a `Codec`.
 *
 * @example
 * import type { Decoder } from "@goodstate/entities/codable";
 * import { Codec } from "@goodstate/entities/codec";
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 *
 * const decoder: Decoder = new Codec();
 * const settings = GMap.decode(JSON.parse(text), decoder);
 */
export interface Decoder {
	/** Returns a new entity decoded from `value`, throwing when it isn't a valid encoded entity. */
	decode(value: unknown): Entity;
}

/**
 * Static side of an entity kind, which decodes that kind's encoded form.
 *
 * @example
 * import type { Decodable } from "@goodstate/entities/codable";
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 * import { RGA } from "@goodstate/entities/kinds/rga";
 *
 * const kinds: Record<string, Decodable> = { LWWRegister, GMap, RGA };
 */
export interface Decodable<Instance extends Entity = Entity> {
	/** Returns an entity of this kind decoded from `encoded`, decoding its children with `decoder`. */
	decode(encoded: Encoded, decoder: Decoder): Instance;
}

/**
 * Asserts that `value` has the envelope of every encoded entity: a `key`, `data` and `metadata` with a string `kind`.
 *
 * @throws {EncodedEntityMalformedError} When `value` lacks any of them or `kind` isn't a string.
 *
 * @example
 * import { assertEncoded } from "@goodstate/entities/codable";
 *
 * const entry: unknown = JSON.parse(message);
 *
 * assertEncoded(entry);
 * entry.metadata.kind; // a string such as "LWWRegister"
 */
export function assertEncoded(value: unknown): asserts value is Encoded {
	if (
		!isObject(value) ||
		!("key" in value) ||
		!("data" in value) ||
		!isObject(value.metadata) ||
		!isString(value.metadata.kind)
	) {
		throw new EncodedEntityMalformedError();
	}
}
