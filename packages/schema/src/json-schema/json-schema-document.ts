/** A JSON Schema 2020-12 document describing a store's root. */
export interface JSONSchemaDocument {
	$schema: "https://json-schema.org/draft/2020-12/schema";
	type: "object";
	properties: Record<string, JSONSchemaNode>;
	required: string[];
	$defs?: Record<string, JSONSchemaNode>;
}

/** A JSON Schema node in the subset goodstate exports. */
export type JSONSchemaNode =
	| { $ref: string }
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
