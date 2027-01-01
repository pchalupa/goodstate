import type { Entity, EntityDelegate as EntityDelegateInterface } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { RGA } from "@goodstate/entities/kinds/rga";

export interface ObservationContext {
	report(entity: Entity, delegate: EntityDelegate): void;
}

/** Each container shares its delegate with its direct scalar children. */
export class EntityDelegate implements EntityDelegateInterface {
	public readonly entity: Entity;
	public readonly parent: EntityDelegate | undefined;
	/** Top-level root containing this entity, unset on the store's outer map. */
	public readonly field: Entity | undefined;

	readonly #context: ObservationContext;

	private constructor(entity: Entity, context: ObservationContext, parent?: EntityDelegate) {
		this.entity = entity;
		this.parent = parent;
		this.#context = context;

		if (parent) this.field = parent.field ?? entity;
	}

	public static attach(entity: Entity, context: ObservationContext, parent?: EntityDelegate): void {
		const delegate = new EntityDelegate(entity, context, parent);

		entity.delegate = delegate;
		delegate.#adoptChildren(entity);
	}

	public entityDidChange(entity: Entity): void {
		this.#context.report(entity, this);
		this.#adoptChildren(entity);
	}

	#adoptChildren(entity: Entity): void {
		if (GMap.is(entity) || RGA.is(entity)) {
			for (const child of Object.values(entity.current)) {
				if (child.delegate === undefined) {
					if (GMap.is(child) || RGA.is(child)) {
						EntityDelegate.attach(child, this.#context, this);
					} else {
						child.delegate = this;
					}
				}
			}
		}
	}
}
