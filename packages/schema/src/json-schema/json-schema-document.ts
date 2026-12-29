/** The JSON Schema dialect every exported document declares. */
export const JSON_SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema" as const;

/** A JSON Schema 2020-12 document describing a store's whole state, one property per root. */
export interface JSONSchemaDocument {
	$schema: typeof JSON_SCHEMA_DIALECT;
	type: "object";
	properties: Record<string, JSONSchemaNode>;
	required: string[];
}

/** A JSON Schema node in the subset goodstate exports. */
export type JSONSchemaNode =
	| (JSONSchemaAnnotations & { type: "string"; enum?: string[] })
	| (JSONSchemaAnnotations & { type: "number" })
	| (JSONSchemaAnnotations & { type: "boolean" })
	| (JSONSchemaAnnotations & { type: "object"; properties: Record<string, JSONSchemaNode>; required: string[] })
	| (JSONSchemaAnnotations & { type: "array"; items: JSONSchemaNode });

/** Annotations any exported node may carry. */
interface JSONSchemaAnnotations {
	title?: string;
	description?: string;
}
