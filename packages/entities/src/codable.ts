import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

import type { Entity } from "./entity";
import { EncodedEntityMalformedError } from "./errors/encoded-entity-malformed-error";

/**
 * Encoded form of an entity, as stored and sent between replicas.
 *
 * @example
 * { key: "language", data: "en", metadata: { kind: "LWWRegister", timestamp: "2024-11-10T12:39:10.776Z+00002+…" } }
 */
export interface Encoded<Data = unknown, Metadata extends { kind: string } = { kind: string }> {
	/** Replicas only merge entities with the same key */
	key: string;
	data: Data;
	metadata: Metadata;
}

export interface Encodable {
	encode(): Encoded;
}

export interface Decoder {
	decode(value: unknown): Entity;
}

export interface Decodable<Instance extends Entity = Entity> {
	decode(encoded: Encoded, decoder: Decoder): Instance;
}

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
