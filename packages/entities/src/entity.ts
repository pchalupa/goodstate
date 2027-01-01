import { ID } from "@goodstate/id";
import type { Delegatable } from "@goodstate/observable";

import type { Encodable, Encoded } from "./codable";
import { EntityMismatchError } from "./errors/entity-mismatch-error";

/**
 * Recursively unwraps an entity type into its plain value type.
 *
 * @example
 * import type { InferValueType } from "@goodstate/entities/entity";
 * import type { GMap } from "@goodstate/entities/kinds/g-map";
 * import type { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * type Settings = InferValueType<GMap<{ language: LWWRegister<string> }>>; // { language: string }
 */
export type InferValueType<Value> =
	Value extends Entity<infer Current>
		? Current extends object
			? { [Key in keyof Current]: InferValueType<Current[Key]> }
			: Current
		: Value;

/**
 * Receives changes to one entity. Children report to their own delegates.
 *
 * @example
 * import type { EntityDelegate } from "@goodstate/entities/entity";
 *
 * const logger: EntityDelegate = {
 * 	entityDidChange: (entity) => console.log(entity.key),
 * };
 * title.delegate = logger;
 */
export interface EntityDelegate {
	/** Called after a local write or merge changes this entity. */
	entityDidChange(entity: Entity): void;
}

/**
 * Base class for replicated data types that converge through {@link Entity.merge}.
 *
 * @example
 * import type { Entity } from "@goodstate/entities/entity";
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * const title: Entity<string, "LWWRegister"> = new LWWRegister("Draft", "title");
 * title.encode().metadata.kind; // "LWWRegister"
 */
export abstract class Entity<Value = unknown, Kind extends string = string>
	implements Delegatable<EntityDelegate>, Encodable
{
	/** Discriminator stored in `metadata.kind`. */
	public readonly kind: Kind;
	/** Receives this entity's own changes. */
	public delegate?: EntityDelegate;

	readonly #key: string;

	/**
	 * Identifies an entity across replicas.
	 *
	 * @param key Shared by all copies. Defaults to a random UUID.
	 */
	constructor(kind: Kind, key: string = ID.create()) {
		this.kind = kind;
		this.#key = key;
	}

	/** Stable identity across replicas. */
	public get key(): string {
		return this.#key;
	}

	/** Current value with child entities still wrapped. */
	public abstract get current(): Value;
	/** Records a local write. */
	public abstract set current(value: Value);

	/** Merges in place. Pass a decoded copy because merging can mutate `remote` or adopt its children. */
	public abstract merge(remote: Entity): Entity;

	/**
	 * Transforms children while retaining the parent key.
	 *
	 * Preserve each child's key or return `undefined` to omit it.
	 *
	 * @example
	 * const registersOnly = entity.derive((child) => {
	 * 	if (LWWRegister.is(child)) return child;
	 * });
	 */
	public abstract derive(transform: (child: Entity, key: string) => Entity | undefined): Entity;

	/**
	 * Encodes the entire subtree for storage or sync.
	 *
	 * @example
	 * localStorage.setItem(entity.key, JSON.stringify(entity.encode()));
	 */
	public abstract encode(): Encoded<unknown, { kind: Kind }>;

	protected didChange(): void {
		this.delegate?.entityDidChange(this);
	}

	/**
	 * Updates the current value. For frozen maps and lists, return a new object or array.
	 *
	 * @example
	 * counter.set((count) => count + 1);
	 */
	public set(updater: (current: Value) => Value): void {
		this.current = updater(this.current);
	}

	/**
	 * Lets `JSON.stringify` serialize the tree as plain values.
	 *
	 * @example
	 * JSON.stringify(new GMap({ title: new LWWRegister("Draft") })); // '{"title":"Draft"}'
	 */
	public toJSON(): Value {
		return this.current;
	}

	/**
	 * Accepts instances of every entity kind.
	 *
	 * @example
	 * if (Entity.is(value)) console.log(value.kind);
	 */
	public static is(entity: unknown): entity is Entity {
		return entity instanceof Entity;
	}

	/**
	 * Narrows a value to an entity of any kind.
	 *
	 * @throws {EntityMismatchError} If the value isn't an `Entity` instance.
	 *
	 * @example
	 * Entity.assert(value);
	 * localStorage.setItem(value.key, JSON.stringify(value.encode()));
	 */
	public static assert(entity: unknown): asserts entity is Entity {
		if (!Entity.is(entity)) throw new EntityMismatchError("Entity");
	}
}
