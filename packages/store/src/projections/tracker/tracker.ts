import type { Entity } from "@goodstate/entities/entity";
import { isObject } from "@goodstate/guards/is-object";
import type { Reader, Shape } from "@goodstate/schema/shape";

/** Read-only view of a draft tracker, which reconcilers use to find what a recipe changed. */
export interface ReadonlyTracker {
	readonly entity: Entity;
	readonly proxy: object;
	/** Copy the proxy wraps, holding a default in place of each child the recipe hasn't read. */
	readonly target: object;
	/** Child trackers that became dirty, in the order they did. */
	readonly changed: readonly ReadonlyTracker[];
	/** Whether the recipe wrote to this draft object itself. */
	readonly written: boolean;
	/** Whether the recipe wrote to this draft object or to anything below it. */
	readonly dirty: boolean;
	/** Returns the child entity at `key` when the recipe neither read nor replaced it. */
	unread(key: string | number): Entity | undefined;
}

/** Entity a draft reads, with the tracker of the draft object that holds it. */
export interface Tracked {
	readonly entity: Entity;
	readonly parent?: Tracker;
}

/** Key that makes a draft proxy return its tracker. */
const self = Symbol("draft tracker");

/** Proxy handler behind one draft object, which copies its entity lazily and records writes for reconcile. */
export abstract class Tracker<Value extends object = object> implements ReadonlyTracker, ProxyHandler<Value> {
	public readonly target: Value;
	public readonly proxy: Value;
	/** Draft this tracker belongs to. */
	public readonly drafts: Reader<Tracked>;
	public written = false;
	public dirty = false;

	readonly #parent: Tracker | undefined;
	readonly #changed: Tracker[] = [];

	constructor(target: Value, drafts: Reader<Tracked>, parent: Tracker | undefined) {
		this.target = target;
		this.proxy = new Proxy(target, this);
		this.drafts = drafts;
		this.#parent = parent;
	}

	public abstract get entity(): Entity;

	public get changed(): readonly Tracker[] {
		return this.#changed;
	}

	public get(_target: Value, key: string | symbol): unknown {
		if (key === self) return this;

		return this.settle(key);
	}

	public getOwnPropertyDescriptor(target: Value, key: string | symbol): PropertyDescriptor | undefined {
		this.settle(key);

		return Reflect.getOwnPropertyDescriptor(target, key);
	}

	public preventExtensions(target: Value): boolean {
		this.fill();

		for (const key of Object.keys(target)) this.settle(key);

		return Reflect.preventExtensions(target);
	}

	public set(target: Value, key: string | symbol, value: unknown): boolean {
		this.#write(key);

		return Reflect.set(target, key, value);
	}

	public deleteProperty(target: Value, key: string | symbol): boolean {
		this.#write(key);

		return Reflect.deleteProperty(target, key);
	}

	public defineProperty(target: Value, key: string | symbol, descriptor: PropertyDescriptor): boolean {
		this.fill();
		this.settle(key);
		this.#write(key);

		return Reflect.defineProperty(target, key, descriptor);
	}

	/** Copies what the entity holds now into `target`, so the draft keeps showing it once the entity changes. */
	public abstract fill(): void;

	public abstract unread(key: string | number): Entity | undefined;

	/** Returns what `target` holds at `key`, first reading an unread child into it. */
	protected abstract settle(key: string | symbol): unknown;

	/** Makes `target` ready for the recipe to replace what it holds at `key`. */
	protected abstract prepare(key: string | symbol): void;

	/** Returns the draft value of a child entity. */
	protected track<Child>(entity: Entity, shape: Shape<Child>): Child {
		return shape.read({ entity, parent: this }, this.drafts);
	}

	#write(key: string | symbol): void {
		this.prepare(key);
		this.written = true;
		this.#mark();
	}

	/** Marks this tracker and its ancestors dirty, adding each to its parent's changes once. */
	#mark(): void {
		if (this.dirty) return;

		this.dirty = true;

		if (this.#parent) {
			this.#parent.#changed.push(this);
			this.#parent.#mark();
		}
	}

	/** Returns the tracker behind a draft proxy, or `undefined` for any other value. */
	public static of(value: unknown): Tracker | undefined {
		if (isObject(value)) {
			const tracker: unknown = Reflect.get(value, self);

			if (tracker instanceof Tracker) return tracker;
		}
	}
}
