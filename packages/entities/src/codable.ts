import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { Entity } from "./entity";
import { EncodedEntityMalformedError } from "./errors/encoded-entity-malformed-error";

/**
 * Entity data and merge metadata for storage or sync.
 *
 * @example
 * import type { Encoded } from "@goodstate/entities/codable";
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * const entry: Encoded<string> = new LWWRegister("en", "language").encode();
 * entry.data; // "en"
 * entry.metadata.kind; // "LWWRegister"
 */
export interface Encoded<Data = unknown, Metadata extends { kind: string } = { kind: string }> {
	/** Stable identity across replicas. */
	key: string;
	/** Register value, encoded map fields or list items. */
	data: Data;
	/** Entity kind and merge details such as the write time. */
	metadata: Metadata;
}

/**
 * Value that can encode itself for storage or sync.
 *
 * @example
 * import type { Encodable } from "@goodstate/entities/codable";
 *
 * function save(name: string, value: Encodable): void {
 * 	localStorage.setItem(name, JSON.stringify(value.encode()));
 * }
 */
export interface Encodable {
	/** Includes all nested entities. */
	encode(): Encoded;
}

/**
 * Decodes child entities for maps and lists.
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
	/** Builds a fresh entity or throws on invalid input. */
	decode(value: unknown): Entity;
}

/**
 * Static decoder for one entity kind.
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
	/** Delegates nested entities to `decoder`. */
	decode(encoded: Encoded, decoder: Decoder): Instance;
}

/**
 * Checks the shared envelope without validating the payload.
 *
 * @throws {EncodedEntityMalformedError} If `key` or `data` is missing or `metadata.kind` isn't a string.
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
