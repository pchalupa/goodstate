import { EntityError } from "./entity-error";

/** Raised when decoded RGA items have no position that orders them into the list. */
export class RGAItemsUnplacedError extends EntityError {
	public override readonly name = "RGAItemsUnplacedError";

	constructor(keys: readonly string[]) {
		super(`RGA items ${keys.map((key) => JSON.stringify(key)).join(", ")} have no reachable position.`);
	}
}
