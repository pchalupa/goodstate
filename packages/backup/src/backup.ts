import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { Schema } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { ObjectShape } from "@goodstate/schema/object-shape";

import packageJson from "../package.json" with { type: "json" };
import { BackupError } from "./errors/backup-error";
import { BackupMalformedError } from "./errors/backup-malformed-error";
import { BackupSchemaMismatchError } from "./errors/backup-schema-mismatch-error";

/**
 * Store operations needed to export and restore backups.
 *
 * @example
 * import { Backup, type BackupStore } from "@goodstate/backup";
 *
 * const toFile = (store: BackupStore) => new File([Backup.export(store)], "backup.json", { type: "application/json" });
 */
export interface BackupStore {
	/** Schema stored in the backup and checked on import. */
	readonly schema: Schema;
	/** Encodes all roots for the backup's `content`. */
	encode(): { data: Readonly<Record<string, unknown>> };
	/** Merges all backed-up roots in one change. */
	merge(entries: Readonly<Record<string, unknown>>): void;
}

/**
 * Exports a store as JSON and restores it by merging newer edits.
 *
 * @example
 * import { Backup } from "@goodstate/backup";
 *
 * const json = Backup.export(store);
 * Backup.import(otherStore, json);
 */
export class Backup {
	static readonly #formatUrl = "https://goodstate.dev/schemas/backup/v1.json";
	static readonly #producer = { name: packageJson.name, version: packageJson.version };

	/** Includes the schema and every encoded root in the backup. */
	public static export(store: Pick<BackupStore, "schema" | "encode">): string {
		const produced = new Date().toISOString();
		const schema = store.schema.toJSONSchema();
		const content = store.encode().data;
		const file = {
			$schema: Backup.#formatUrl,
			producer: Backup.#producer,
			produced,
			schema,
			content,
		};

		return JSON.stringify(file, null, "\t");
	}

	/**
	 * Merges a backup into the store, preserving newer local edits.
	 *
	 * @throws {BackupMalformedError} If reading or merging fails. Check `cause` for the original error. A throwing
	 * change listener can leave the merge applied.
	 * @throws {BackupSchemaMismatchError} Before merging if the local schema lacks a property or literal, or a type
	 * changed.
	 */
	public static import(store: Pick<BackupStore, "schema" | "merge">, json: string): void {
		try {
			const file: unknown = JSON.parse(json);

			if (!isPlainObject(file) || file.$schema !== Backup.#formatUrl || !isPlainObject(file.content)) {
				throw new BackupMalformedError();
			}

			const remote = Schema.fromJSONSchema(file.schema);

			Backup.#assertCompatible(store.schema, remote);

			store.merge(file.content);
		} catch (error) {
			if (BackupError.is(error)) throw error;

			throw new BackupMalformedError({ cause: error });
		}
	}

	/** Every remote value must fit the local schema, even inside nested arrays. */
	static #assertCompatible(local: Pick<Schema, "properties">, remote: Pick<Schema, "properties">): void {
		for (const key in remote.properties) {
			if (!Object.hasOwn(local.properties, key)) throw new BackupSchemaMismatchError();

			let localShape = local.properties[key];
			let remoteShape = remote.properties[key];

			while (ArrayShape.is(localShape) && ArrayShape.is(remoteShape)) {
				localShape = localShape.items;
				remoteShape = remoteShape.items;
			}

			if (ObjectShape.is(localShape) && ObjectShape.is(remoteShape)) {
				Backup.#assertCompatible(localShape, remoteShape);
			} else if (EnumerationShape.is(localShape) && EnumerationShape.is(remoteShape)) {
				const localLiterals = localShape.literals;

				if (remoteShape.literals.some((literal) => !localLiterals.includes(literal))) {
					throw new BackupSchemaMismatchError();
				}
			} else if (localShape.type !== remoteShape.type) {
				throw new BackupSchemaMismatchError();
			}
		}
	}
}
