import { assertEncoded, type Encoded } from "./codable";
import type { Entity } from "./entity";
import { EntityKindUnknownError } from "./errors/entity-kind-unknown-error";
import { LWWMap } from "./kinds/lww-map";
import { LWWRegister } from "./kinds/lww-register";
import { RGA } from "./kinds/rga";

/** Entity classes `Codec` can decode, keyed by `metadata.kind`. Register new kinds here. */
export const entities: { LWWRegister: typeof LWWRegister; LWWMap: typeof LWWMap; RGA: typeof RGA } = {
	LWWRegister,
	LWWMap,
	RGA,
};

export function assertDecodable(kind: string): asserts kind is keyof typeof entities {
	if (!Object.hasOwn(entities, kind)) throw new EntityKindUnknownError(kind, Object.keys(entities));
}

/**
 * Converts entities to and from their {@link Encoded} form.
 *
 * @example
 * const codec = new Codec();
 * const copy = codec.decode(JSON.parse(JSON.stringify(codec.encode(entity))));
 */
export class Codec {
	public encode(entity: Entity): Encoded {
		return entity.encode();
	}

	/**
	 * Decodes an untrusted value into a new entity tree.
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
