import { EntityError } from "./entity-error";

/**
 * Raised when decoded RGA items have no position that orders them into the list.
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 * import { RGAItemsUnplacedError } from "@goodstate/entities/errors/rga-items-unplaced-error";
 *
 * try {
 * 	new Codec().decode(JSON.parse(text));
 * } catch (error) {
 * 	if (!RGAItemsUnplacedError.is(error)) throw error;
 *
 * 	console.warn("A list lost the positions of some items.", error);
 * }
 */
export class RGAItemsUnplacedError extends EntityError {
	public override readonly name = "RGAItemsUnplacedError";

	constructor(keys: readonly string[]) {
		super(`RGA items ${keys.map((key) => JSON.stringify(key)).join(", ")} have no reachable position.`);
	}
}
