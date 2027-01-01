import type { Entity } from "@goodstate/entities/entity";
import { isObject } from "@goodstate/guards/is-object";

import type { Projector } from "../projector";
import type { Trackers } from "./trackers";

/** Tracks the changes a reconciler needs to visit. */
export interface ReadonlyTracker {
	readonly entity: Entity;
	readonly proxy: object;
	/** Empty until filled. Unread children stay as entities. */
	readonly target: Record<string, unknown> | unknown[];
	/** Dirty children in the order they first changed. */
	readonly changed: readonly ReadonlyTracker[];
	readonly filled: boolean;
	/** The recipe wrote directly to this object. */
	readonly written: boolean;
	/** Includes writes to descendants. */
	readonly dirty: boolean;
}

const self = Symbol("draft tracker");

/** Copies draft data lazily and tracks writes through the proxy. */
export abstract class Tracker<
	Source extends Entity = Entity,
	Target extends Record<string, unknown> | unknown[] = Record<string, unknown> | unknown[],
>
	implements ReadonlyTracker, ProxyHandler<object>
{
	public readonly entity: Source;
	public readonly target: Target;
	public readonly trackers: Trackers;
	public readonly proxy: object;
	public filled = false;
	public written = false;
	public dirty = false;

	readonly #parent: Tracker | undefined;
	readonly #changed: Tracker[] = [];

	constructor(entity: Source, target: Target, parent: Tracker | undefined, trackers: Trackers) {
		this.entity = entity;
		this.target = target;
		this.#parent = parent;
		this.trackers = trackers;
		this.proxy = new Proxy(target, this);
	}

	public get changed(): readonly Tracker[] {
		return this.#changed;
	}

	public get(_target: object, key: string | symbol): unknown {
		if (key === self) return this;

		return this.#settle(key);
	}

	public has(_target: object, key: string | symbol): boolean {
		this.fill();

		return Reflect.has(this.target, key);
	}

	public ownKeys(): ArrayLike<string | symbol> {
		this.fill();

		return Reflect.ownKeys(this.target);
	}

	public getOwnPropertyDescriptor(_target: object, key: string | symbol): PropertyDescriptor | undefined {
		this.#settle(key);

		return Reflect.getOwnPropertyDescriptor(this.target, key);
	}

	public preventExtensions(): boolean {
		this.fill();

		for (const key of Object.keys(this.target)) this.#settle(key);

		return Reflect.preventExtensions(this.target);
	}

	public set(_target: object, key: string | symbol, value: unknown): boolean {
		this.write();

		return Reflect.set(this.target, key, value);
	}

	public deleteProperty(_target: object, key: string | symbol): boolean {
		this.write();

		return Reflect.deleteProperty(this.target, key);
	}

	public defineProperty(_target: object, key: string | symbol, descriptor: PropertyDescriptor): boolean {
		this.write();
		this.#settle(key);

		return Reflect.defineProperty(this.target, key, descriptor);
	}

	public fill(): void {
		if (this.filled) return;

		this.filled = true;
		this.seed();
	}

	/** Leave child entities unresolved until first read. */
	protected abstract seed(): void;

	protected abstract deferred(key: string | symbol, value: unknown): value is Entity;

	protected abstract child(key: string | symbol): Projector | undefined;

	/** Undeclared children stay as entities. */
	protected track(entity: Entity, key: string | symbol): unknown {
		const child = this.child(key);

		if (child) return child.track(entity, this.trackers, this);

		return entity;
	}

	#settle(key: string | symbol): unknown {
		this.fill();

		const value: unknown = Reflect.get(this.target, key);

		if (!this.deferred(key, value)) return value;

		const resolved = this.track(value, key);

		Reflect.set(this.target, key, resolved);

		return resolved;
	}

	protected write(): void {
		this.fill();
		this.written = true;
		this.#mark();
	}

	/** Each dirty tracker enters its parent's change list once. */
	#mark(): void {
		if (this.dirty) return;

		this.dirty = true;

		if (this.#parent) {
			this.#parent.#changed.push(this);
			this.#parent.#mark();
		}
	}

	public static is(value: unknown): value is Tracker {
		return value instanceof Tracker;
	}

	public static of(value: unknown): Tracker | undefined {
		if (isObject(value)) {
			const tracker: unknown = Reflect.get(value, self);

			if (Tracker.is(tracker)) return tracker;
		}
	}
}
