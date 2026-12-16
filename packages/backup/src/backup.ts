import { isPlainObject } from "@goodstate/guards/is-plain-object";
import { Schema } from "@goodstate/schema";
import { ArrayShape } from "@goodstate/schema/array-shape";
import { EnumerationShape } from "@goodstate/schema/enumeration-shape";
import { ObjectShape } from "@goodstate/schema/object-shape";

import packageJson from "../package.json" with { type: "json" };
import { BackupError } from "./errors/backup-error";
import { BackupMalformedError } from "./errors/backup-malformed-error";
import { BackupSchemaMismatchError } from "./errors/backup-schema-mismatch-error";

/** The part of a store a backup reads and writes. */
export interface BackupStore {
	readonly schema: Schema;
	encode(): { data: Readonly<Record<string, unknown>> };
	merge(entries: Readonly<Record<string, unknown>>): void;
}

/** Exports a store to self-describing JSON and imports such JSON back by merging it. */
export class Backup {
	private static formatUrl = "https://goodstate.dev/schemas/backup/v1.json";
	private static producer = { name: packageJson.name, version: packageJson.version };

	/** Returns the store as backup JSON. */
	public static export(store: Pick<BackupStore, "schema" | "encode">): string {
		const produced = new Date().toISOString();
		const schema = store.schema.toJSONSchema();
		const content = store.encode().data;
		const file = {
			$schema: Backup.formatUrl,
			producer: Backup.producer,
			produced,
			schema,
			content,
		};

		return JSON.stringify(file, null, "\t");
	}

	/** Imports backup JSON into the store by merging it. */
	public static import(store: Pick<BackupStore, "schema" | "merge">, json: string): void {
		try {
			const file: unknown = JSON.parse(json);

			if (!isPlainObject(file) || file.$schema !== Backup.formatUrl || !isPlainObject(file.content)) {
				throw new BackupMalformedError();
			}

			const remote = Schema.fromJSONSchema(file.schema);

			Backup.assertCompatible(store.schema, remote);

			store.merge(file.content);
		} catch (error) {
			if (error instanceof BackupError) throw error;

			throw new BackupMalformedError({ cause: error });
		}
	}

	/** Throws when the local schema can't hold every value of the remote schema. */
	private static assertCompatible(local: Pick<Schema, "properties">, remote: Pick<Schema, "properties">): void {
		for (const key in remote.properties) {
			if (!Object.hasOwn(local.properties, key)) throw new BackupSchemaMismatchError();

			let localShape = local.properties[key];
			let remoteShape = remote.properties[key];

			while (ArrayShape.is(localShape) && ArrayShape.is(remoteShape)) {
				localShape = localShape.items;
				remoteShape = remoteShape.items;
			}

			if (ObjectShape.is(localShape) && ObjectShape.is(remoteShape)) {
				Backup.assertCompatible(localShape, remoteShape);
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
