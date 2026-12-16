import type { JSONSchemaDocument } from "./json-schema-document";

/** Converts between shapes and JSON Schema 2020-12 documents. */
export abstract class JSONSchemaConverter {
	/** The JSON Schema dialect every exported document declares. */
	public static readonly dialect: JSONSchemaDocument["$schema"] = "https://json-schema.org/draft/2020-12/schema";

	/** Escapes a token for use as a JSON Pointer token. */
	protected static escape(token: string): string {
		return token.replaceAll("~", "~0").replaceAll("/", "~1");
	}
}
