/**
 * Values cached per weakly held key, each recomputed once the key's version changes.
 *
 * @example
 * import { VersionedCache } from "@goodstate/cache/versioned-cache";
 * import type { Entity } from "@goodstate/entities/entity";
 *
 * const json = new VersionedCache<Entity, string>();
 *
 * json.ensure(entity, entity.revision, () => JSON.stringify(entity)); // serializes
 * json.ensure(entity, entity.revision, () => JSON.stringify(entity)); // cached until the entity changes
 */
export class VersionedCache<Key extends object, Value> {
	readonly #entries = new WeakMap<Key, { value: Value; version: number }>();

	/** Returns the value cached for `key`, recomputing it with `load` when `version` differs from the cached one. */
	public ensure(key: Key, version: number, load: (key: Key) => Value): Value {
		const entry = this.#entries.get(key);

		if (entry && entry.version === version) return entry.value;

		const value = load(key);

		this.#entries.set(key, { value, version });

		return value;
	}
}
