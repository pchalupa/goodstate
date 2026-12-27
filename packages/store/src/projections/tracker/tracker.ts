import type { Entity } from "@goodstate/entities/entity";
import { isObject } from "@goodstate/guards/is-object";

import type { Projector } from "../projector";
import type { Trackers } from "./trackers";

/** Read-only view of a draft tracker, which reconcilers use to find what a recipe changed. */
export interface ReadonlyTracker {
	readonly entity: Entity;
	readonly proxy: object;
	/** Copy the proxy wraps: empty until `filled`, then holding unread children as their entities. */
	readonly target: Record<string, unknown> | unknown[];
	/** Child trackers that became dirty, in the order they did. */
	readonly changed: readonly ReadonlyTracker[];
	/** Whether `target` holds the entity's fields yet. */
	readonly filled: boolean;
	/** Whether the recipe wrote to this draft object itself. */
	readonly written: boolean;
	/** Whether the recipe wrote to this draft object or to anything below it. */
	readonly dirty: boolean;
}

/** Key that makes a draft proxy return its tracker. */
const self = Symbol("draft tracker");

/** Proxy handler behind one draft object, which copies its entity lazily and records writes for reconcile. */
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
	private parent: Tracker | undefined;
	private changes: Tracker[] = [];

	constructor(entity: Source, target: Target, parent: Tracker | undefined, trackers: Trackers) {
		this.entity = entity;
		this.target = target;
		this.parent = parent;
		this.trackers = trackers;
		this.proxy = new Proxy(target, this);
	}

	public get changed(): readonly Tracker[] {
		return this.changes;
	}

	public get(_target: object, key: string | symbol): unknown {
		if (key === self) return this;

		return this.settle(key);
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
		this.settle(key);

		return Reflect.getOwnPropertyDescriptor(this.target, key);
	}

	public preventExtensions(): boolean {
		this.fill();

		for (const key of Object.keys(this.target)) this.settle(key);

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
		this.settle(key);

		return Reflect.defineProperty(this.target, key, descriptor);
	}

	/** Seeds `target` from the entity on first call. */
	public fill(): void {
		if (this.filled) return;

		this.filled = true;
		this.seed();
	}

	/** Copies the entity's fields into `target`, deferring child entities until they're read. */
	protected abstract seed(): void;

	/** Returns whether `value` at `key` is a child entity that still needs tracking. */
	protected abstract deferred(key: string | symbol, value: unknown): value is Entity;

	/** Returns the projector of the child at `key`, or `undefined` when `key` isn't a declared child. */
	protected abstract child(key: string | symbol): Projector | undefined;

	/** Returns the draft value of the child entity at `key`, or the entity itself when no projector declares it. */
	protected track(entity: Entity, key: string | symbol): unknown {
		const child = this.child(key);

		if (child) return child.track(entity, this.trackers, this);

		return entity;
	}

	/** Reads `key` from `target`, swapping a deferred child entity for its draft value. */
	private settle(key: string | symbol): unknown {
		this.fill();

		const value: unknown = Reflect.get(this.target, key);

		if (!this.deferred(key, value)) return value;

		const resolved = this.track(value, key);

		Reflect.set(this.target, key, resolved);

		return resolved;
	}

	private write(): void {
		this.fill();
		this.written = true;
		this.mark();
	}

	/** Marks this tracker and its ancestors dirty, adding each to its parent's changes once. */
	private mark(): void {
		if (this.dirty) return;

		this.dirty = true;

		if (this.parent) {
			this.parent.changes.push(this);
			this.parent.mark();
		}
	}

	public static is(value: unknown): value is Tracker {
		return value instanceof Tracker;
	}

	/** Returns the tracker behind a draft proxy, or `undefined` for any other value. */
	public static of(value: unknown): Tracker | undefined {
		if (isObject(value)) {
			const tracker: unknown = Reflect.get(value, self);

			if (Tracker.is(tracker)) return tracker;
		}
	}
}
