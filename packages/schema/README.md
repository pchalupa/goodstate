# @goodstate/schema

Typed schema builders that describe the shape of store state.

The package ships the `goodstate-schema-changes` agent skill in `skills/goodstate-schema-changes`, which teaches coding agents which schema changes are safe, how to deprecate a property instead of renaming or removing it, and how to handle unknown enumeration values.

## Installation

```sh
npm install @goodstate/schema
```

## Usage

```ts
import { array, boolean, enumeration, type Infer, number, object, Schema, string } from "@goodstate/schema";

const todo = object({
	id: string(),
	title: string().describe("What needs to be done."),
	priority: number(),
	done: boolean(),
	status: enumeration("todo", "in-progress", "done"),
}).entitle("todo");

export const schema = new Schema({ todos: array(todo) });

export type Todo = Infer<typeof todo>;
```

The root of a store is a `Schema`. Each of its properties is a root the store persists and syncs on its own. Use `object()` for objects inside it.

## JSON Schema

A `Schema` converts to and from a [JSON Schema 2020-12](https://json-schema.org/draft/2020-12/schema) document, so you can store it next to your data or send it to a server.

```ts
const document = schema.toJSONSchema();
const restored = Schema.fromJSONSchema(document);
```

Every property is listed in `required`, and every node is written inline, with its `title` and `description` beside it. For the schema above, the document is:

```json
{
	"$schema": "https://json-schema.org/draft/2020-12/schema",
	"type": "object",
	"properties": {
		"todos": {
			"type": "array",
			"items": {
				"type": "object",
				"title": "todo",
				"properties": {
					"id": { "type": "string" },
					"title": { "type": "string", "description": "What needs to be done." },
					"priority": { "type": "number" },
					"done": { "type": "boolean" },
					"status": { "type": "string", "enum": ["todo", "in-progress", "done"] }
				},
				"required": ["id", "title", "priority", "done", "status"]
			}
		}
	},
	"required": ["todos"]
}
```

`toJSONSchema()` throws a `ShapeUnsupportedError` when a shape isn't one of the built-in shapes.

`fromJSONSchema()` reads only what a goodstate schema can express, which is exactly what `toJSONSchema()` writes. Anything else, such as `minLength`, `anyOf`, an optional property or a `$ref`, throws a `JSONSchemaUnsupportedError` whose message names what it couldn't read:

```ts
import { Schema } from "@goodstate/schema";
import { JSONSchemaUnsupportedError } from "@goodstate/schema/errors/json-schema-unsupported-error";

try {
	Schema.fromJSONSchema(document);
} catch (error) {
	if (error instanceof JSONSchemaUnsupportedError) console.error(error.message); // Unsupported keyword "minLength"
}
```
