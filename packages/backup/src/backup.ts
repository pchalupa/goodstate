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
 * The part of a store a backup reads and writes.
 *
 * @example
 * import { Backup, type BackupStore } from "@goodstate/backup";
 *
 * const toFile = (store: BackupStore) => new File([Backup.export(store)], "backup.json", { type: "application/json" });
 */
export interface BackupStore {
	/** Schema an export records and an import checks the backup's schema against. */
	readonly schema: Schema;
	/** Returns every root's encoded entry in `data`, which an export writes as its `content`. */
	encode(): { data: Readonly<Record<string, unknown>> };
	/** Merges a backup's `content`, keyed by root name, in one change. */
	merge(entries: Readonly<Record<string, unknown>>): void;
}

/**
 * Backups of a store as self-describing JSON, imported back by merging so an older backup never undoes later edits.
 *
 * @example
 * import { Backup } from "@goodstate/backup";
 *
 * await saveFile("backup.json", Backup.export(store));
 *
 * Backup.import(store, await openFile());
 */
export class Backup {
	static readonly #formatUrl = "https://goodstate.dev/schemas/backup/v1.json";
	static readonly #producer = { name: packageJson.name, version: packageJson.version };

	/** Returns the store as backup JSON. */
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
	 * Merges backup JSON into the store, keeping the newer edit wherever the two conflict.
	 *
	 * @throws {BackupMalformedError} When `json` isn't a backup this version can read, with the underlying error as its
	 * `cause` if there is one. Nothing is merged then.
	 * @throws {BackupSchemaMismatchError} When the store's schema can't hold the backup's, such as a property or an
	 * enumeration literal it lacks or a changed type. Nothing is merged then.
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

	/** Throws when the local schema can't hold every value of the remote schema. */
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
