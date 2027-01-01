import { assertEncoded, type Encoded } from "./codable";
import type { Entity } from "./entity";
import { EntityKindUnknownError } from "./errors/entity-kind-unknown-error";
import { GMap } from "./kinds/g-map";
import { LWWRegister } from "./kinds/lww-register";
import { RGA } from "./kinds/rga";

/**
 * Decoders indexed by `metadata.kind`.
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
 * Checks that `Codec` recognizes the entity kind.
 *
 * @throws {EntityKindUnknownError} If `kind` is absent from {@link entities}.
 *
 * @example
 * import { assertDecodable } from "@goodstate/entities/codec";
 *
 * assertDecodable("GMap");
 * assertDecodable("Unknown"); // throws EntityKindUnknownError
 */
export function assertDecodable(kind: string): asserts kind is keyof typeof entities {
	if (!Object.hasOwn(entities, kind)) throw new EntityKindUnknownError(kind, Object.keys(entities));
}

/**
 * Encodes and decodes entire entity trees.
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 *
 * const codec = new Codec();
 * const copy = codec.decode(JSON.parse(JSON.stringify(codec.encode(entity))));
 */
export class Codec {
	/** Includes all nested entities. */
	public encode(entity: Entity): Encoded {
		return entity.encode();
	}

	/**
	 * Decodes an entity tree and advances the local clock so later local writes win.
	 *
	 * @throws {EncodedEntityMalformedError} For invalid entity data.
	 * @throws {EntityKindUnknownError} For an unregistered `metadata.kind`.
	 * @throws {RGAItemsUnplacedError} For list items without a reachable position.
	 * @throws {TimestampMalformedError} For an invalid timestamp.
	 */
	public decode(value: unknown): Entity {
		assertEncoded(value);
		assertDecodable(value.metadata.kind);

		const entity = entities[value.metadata.kind];

		return entity.decode(value, { decode: (child) => this.decode(child) });
	}
}
