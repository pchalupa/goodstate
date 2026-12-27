import { ID } from "@goodstate/id";
import type { Delegatable } from "@goodstate/observable";

import type { Encodable, Encoded } from "./codable";
import { EntityMismatchError } from "./errors/entity-mismatch-error";

export type InferValueType<Value> =
	Value extends Entity<infer Current>
		? Current extends object
			? { [Key in keyof Current]: InferValueType<Current[Key]> }
			: Current
		: Value;

export interface EntityDelegate {
	/** Called after `entity` itself changed. Its children report their own changes to their own delegates. */
	entityDidChange(entity: Entity): void;
}

/**
 * Base class of the replicated data types (CRDTs). Replicas change their own copies, and {@link Entity.merge} makes
 * them converge.
 *
 * @example
 * const title = new LWWRegister("Draft", "title");
 * const local: Entity = new GMap({ title }, "ticket");
 * const remote = new Codec().decode(JSON.parse(message));
 *
 * title.delegate = { entityDidChange: (entity) => console.log("changed", entity.key) };
 * local.merge(remote);
 * JSON.stringify(local); // '{"title":"…"}'
 */
export abstract class Entity<Value = unknown> implements Delegatable<EntityDelegate>, Encodable {
	public readonly kind: string;
	public delegate?: EntityDelegate;

	#key: string;

	constructor(kind: string, key: string = ID.create()) {
		this.kind = kind;
		this.#key = key;
	}

	public get key(): string {
		return this.#key;
	}

	public abstract get current(): Value;
	public abstract set current(value: Value);

	/** Merges a remote copy of this entity */
	public abstract merge(remote: Entity): Entity;

	/** Returns this entity with each child replaced by `transform`'s result, which keeps the child's key, leaving out children it returns `undefined` for */
	public abstract derive(transform: (child: Entity, key: string) => Entity | undefined): Entity;

	public abstract encode(): Encoded;

	protected didChange(): void {
		this.delegate?.entityDidChange(this);
	}

	public set(updater: (current: Value) => Value): void {
		this.current = updater(this.current);
	}

	public toJSON(): Value {
		return this.current;
	}

	public static is(entity: unknown): entity is Entity {
		return entity instanceof Entity;
	}

	public static assert(entity: unknown): asserts entity is Entity {
		if (!Entity.is(entity)) throw new EntityMismatchError("Entity");
	}
}
