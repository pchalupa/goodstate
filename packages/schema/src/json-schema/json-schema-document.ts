export const JSON_SCHEMA_DIALECT = "https://json-schema.org/draft/2020-12/schema" as const;

/** Each top-level property represents a store root. */
export interface JSONSchemaDocument {
	$schema: typeof JSON_SCHEMA_DIALECT;
	type: "object";
	properties: Record<string, JSONSchemaNode>;
	required: string[];
}

export type JSONSchemaNode =
	| (JSONSchemaAnnotations & { type: "string"; enum?: string[] })
	| (JSONSchemaAnnotations & { type: "number" })
	| (JSONSchemaAnnotations & { type: "boolean" })
	| (JSONSchemaAnnotations & { type: "object"; properties: Record<string, JSONSchemaNode>; required: string[] })
	| (JSONSchemaAnnotations & { type: "array"; items: JSONSchemaNode });

interface JSONSchemaAnnotations {
	title?: string;
	description?: string;
}
