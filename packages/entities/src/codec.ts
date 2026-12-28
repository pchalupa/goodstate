import { assertEncoded, type Encoded } from "./codable";
import type { Entity } from "./entity";
import { EntityKindUnknownError } from "./errors/entity-kind-unknown-error";
import { GMap } from "./kinds/g-map";
import { LWWRegister } from "./kinds/lww-register";
import { RGA } from "./kinds/rga";

/**
 * Entity classes {@link Codec} decodes, keyed by the `metadata.kind` they encode.
 *
 * @example
 * import { entities } from "@goodstate/entities/codec";
 *
 * Object.keys(entities); // ["LWWRegister", "GMap", "RGA"]
 */
export const entities: { LWWRegister: typeof LWWRegister; GMap: typeof GMap; RGA: typeof RGA } = {
	LWWRegister,
	GMap,
	RGA,
};

/**
 * Asserts that `kind` names an entity class {@link Codec} decodes.
 *
 * @throws {EntityKindUnknownError} When {@link entities} has no own entry for `kind`.
 *
 * @example
 * import { assertDecodable } from "@goodstate/entities/codec";
 *
 * assertDecodable(entry.metadata.kind); // throws EntityKindUnknownError for a kind only a newer version knows
 */
export function assertDecodable(kind: string): asserts kind is keyof typeof entities {
	if (!Object.hasOwn(entities, kind)) throw new EntityKindUnknownError(kind, Object.keys(entities));
}

/**
 * Converts entities to and from their {@link Encoded} form.
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 *
 * const codec = new Codec();
 * const copy = codec.decode(JSON.parse(JSON.stringify(codec.encode(entity))));
 */
export class Codec {
	/** Returns `entity` and its children in encoded form. */
	public encode(entity: Entity): Encoded {
		return entity.encode();
	}

	/**
	 * Decodes an untrusted value into a new entity tree and advances the local clock to its newest timestamp, so local
	 * writes made afterwards win over it.
	 *
	 * @throws {EncodedEntityMalformedError} When the value isn't a valid encoded entity.
	 * @throws {EntityKindUnknownError} When `metadata.kind` names no registered entity class.
	 * @throws {RGAItemsUnplacedError} When an encoded RGA has items its positions don't order.
	 * @throws {TimestampMalformedError} When a timestamp can't be parsed.
	 */
	public decode(value: unknown): Entity {
		assertEncoded(value);
		assertDecodable(value.metadata.kind);

		const entity = entities[value.metadata.kind];

		return entity.decode(value, { decode: (child) => this.decode(child) });
	}
}
