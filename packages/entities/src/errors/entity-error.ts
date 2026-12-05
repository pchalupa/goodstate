/** Base class of `@goodstate/entities` errors */
export class EntityError extends Error {
	public override readonly name: string = "EntityError";
}
