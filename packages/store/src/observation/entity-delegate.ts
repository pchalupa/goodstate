import type { Entity, EntityDelegate as EntityDelegateInterface } from "@goodstate/entities/entity";
import { GMap } from "@goodstate/entities/kinds/g-map";
import { RGA } from "@goodstate/entities/kinds/rga";

/** What the store gives the entity delegates of its tree */
export interface ObservationContext {
	/** Takes a change of `entity`, with the delegate that heard it */
	report(entity: Entity, delegate: EntityDelegate): void;
}

/** The store's delegate on one container and on the registers directly in it */
export class EntityDelegate implements EntityDelegateInterface {
	/** Container this is the delegate of */
	public readonly entity: Entity;
	/** Delegate of the container above, which the root has none of */
	public readonly parent: EntityDelegate | undefined;
	/** Top-level entity the container is or sits under, which the root has none of */
	public readonly field: Entity | undefined;

	readonly #context: ObservationContext;

	private constructor(entity: Entity, context: ObservationContext, parent?: EntityDelegate) {
		this.entity = entity;
		this.parent = parent;
		this.#context = context;

		if (parent) this.field = parent.field ?? entity;
	}

	/** Gives `entity` and every container below it a delegate of its own */
	public static attach(entity: Entity, context: ObservationContext, parent?: EntityDelegate): void {
		const delegate = new EntityDelegate(entity, context, parent);

		entity.delegate = delegate;
		delegate.#adoptChildren(entity);
	}

	public entityDidChange(entity: Entity): void {
		this.#context.report(entity, this);
		this.#adoptChildren(entity);
	}

	/** Becomes the delegate of each child of `entity` that has none, or gives it one of its own when it's a container */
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
