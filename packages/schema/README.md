# @goodstate/schema

Describe store state and infer its TypeScript types.

## Installation

```sh
npm install @goodstate/schema
```

## Usage

Each top-level property is a **root**. A change syncs the whole root, so give independent data separate roots.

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

Every property is required. A new store starts with `todos: []`.

| Builder                             | Default              |
| ----------------------------------- | -------------------- |
| `string()`, `number()`, `boolean()` | `""`, `0`, `false`   |
| `enumeration(...)`                  | First literal        |
| `array(...)`                        | Empty array          |
| `object(...)`                       | Each field's default |

## JSON Schema

Export a [JSON Schema 2020-12](https://json-schema.org/draft/2020-12/schema) document and read it back.

```ts
const document = schema.toJSONSchema();
const restored = Schema.fromJSONSchema(document);
```

- `toJSONSchema()` writes built-in shapes inline, including titles and descriptions. Custom shapes throw `ShapeUnsupportedError`.
- `fromJSONSchema()` accepts only documents Goodstate can express. Optional properties, `$ref`, `anyOf` and `minLength` throw `JSONSchemaUnsupportedError`.

```ts
import { JSONSchemaUnsupportedError } from "@goodstate/schema/errors/json-schema-unsupported-error";

try {
	Schema.fromJSONSchema({ ...document, minLength: 1 });
} catch (error) {
	if (error instanceof JSONSchemaUnsupportedError) console.error(error.message);
	else throw error;
}
```

<details>
<summary>Generated JSON for the todo schema</summary>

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

</details>

[Agent skill](https://github.com/pchalupa/goodstate#agent-skills) · `goodstate-schema-changes`
