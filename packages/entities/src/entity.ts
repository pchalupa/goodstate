import { ID } from "@goodstate/id";
import type { Delegatable } from "@goodstate/observable";

import type { Encodable, Encoded } from "./codable";
import { EntityMismatchError } from "./errors/entity-mismatch-error";

/**
 * Plain value an entity type holds once nested entities are replaced by their values.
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
 * Receiver of an entity's own changes, not the ones inside its children.
 *
 * @example
 * import type { Entity, EntityDelegate } from "@goodstate/entities/entity";
 *
 * const changed = new Set<Entity>();
 * const collector: EntityDelegate = {
 * 	entityDidChange: (entity) => {
 * 		changed.add(entity);
 * 	},
 * };
 *
 * title.delegate = collector;
 * done.delegate = collector;
 */
export interface EntityDelegate {
	/**
	 * Reports that `entity` itself changed through a write or a merge.
	 *
	 * Its children report their own changes to their own delegates.
	 */
	entityDidChange(entity: Entity): void;
}

/**
 * Base class of the replicated data types (CRDTs), whose copies on different replicas converge through
 * {@link Entity.merge}.
 *
 * Pass a subclass's kind name as `Kind`, as in `extends Entity<number, "Counter">`, to type `kind` and the encoded
 * `metadata.kind` as that name instead of `string`.
 *
 * @example
 * import { Codec } from "@goodstate/entities/codec";
 * import type { Entity } from "@goodstate/entities/entity";
 * import { GMap } from "@goodstate/entities/kinds/g-map";
 * import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
 *
 * const title = new LWWRegister("Draft", "title");
 * const local: Entity = new GMap({ title }, "ticket");
 *
 * title.delegate = { entityDidChange: (entity) => console.log("changed", entity.key) };
 * local.merge(new Codec().decode(JSON.parse(message))); // logs "changed title" when the remote title is newer
 */
export abstract class Entity<Value = unknown, Kind extends string = string>
	implements Delegatable<EntityDelegate>, Encodable
{
	/** Kind name the encoded form carries in `metadata.kind`, such as `GMap`. */
	public readonly kind: Kind;
	/** Receiver of this entity's own changes. */
	public delegate?: EntityDelegate;

	readonly #key: string;

	/**
	 * Creates an entity of `kind`, the name its encoded form carries.
	 *
	 * @param key Identity every replica's copy must share. A new random UUID when omitted.
	 */
	constructor(kind: Kind, key: string = ID.create()) {
		this.kind = kind;
		this.#key = key;
	}

	/** Identity shared by every replica's copy of this entity. */
	public get key(): string {
		return this.#key;
	}

	/** Value this entity holds, with child entities as entities rather than their values. */
	public abstract get current(): Value;
	/** Writes `value` as a local change. */
	public abstract set current(value: Value);

	/**
	 * Merges `remote`, a copy of this entity from another replica, into this one in place.
	 *
	 * It can change `remote` too and move its children into this entity, so merge a copy decoded with `Codec`.
	 */
	public abstract merge(remote: Entity): Entity;

	/**
	 * Returns an entity with this key and `transform`'s results as children, dropping those it returns `undefined` for.
	 *
	 * `transform` must keep each child's key.
	 *
	 * @example
	 * const registersOnly = entity.derive((child) => {
	 * 	if (LWWRegister.is(child)) return child;
	 * });
	 */
	public abstract derive(transform: (child: Entity, key: string) => Entity | undefined): Entity;

	/**
	 * Returns this entity and its children in encoded form, as stored and sent to other replicas.
	 *
	 * @example
	 * localStorage.setItem(entity.key, JSON.stringify(entity.encode()));
	 */
	public abstract encode(): Encoded<unknown, { kind: Kind }>;

	/** Reports the change to the delegate. */
	protected didChange(): void {
		this.delegate?.entityDidChange(this);
	}

	/**
	 * Replaces the value with what `updater` returns for the current one.
	 *
	 * Maps and lists pass a frozen value, so return a new one instead of changing it.
	 *
	 * @example
	 * counter.set((count) => count + 1);
	 */
	public set(updater: (current: Value) => Value): void {
		this.current = updater(this.current);
	}

	/**
	 * Returns the current value, so `JSON.stringify` writes the entity tree as plain values.
	 *
	 * @example
	 * JSON.stringify(new GMap({ title: new LWWRegister("Draft") })); // '{"title":"Draft"}'
	 */
	public toJSON(): Value {
		return this.current;
	}

	/**
	 * Checks whether `entity` is an instance of any entity kind.
	 *
	 * @example
	 * if (Entity.is(value)) console.log(value.kind);
	 */
	public static is(entity: unknown): entity is Entity {
		return entity instanceof Entity;
	}

	/**
	 * Asserts that `entity` is an instance of any entity kind.
	 *
	 * @throws {EntityMismatchError} When it isn't.
	 *
	 * @example
	 * Entity.assert(value);
	 * localStorage.setItem(value.key, JSON.stringify(value.encode()));
	 */
	public static assert(entity: unknown): asserts entity is Entity {
		if (!Entity.is(entity)) throw new EntityMismatchError("Entity");
	}
}
