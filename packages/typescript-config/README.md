# @goodstate/typescript-config

Shared [TypeScript configuration](https://www.typescriptlang.org/tsconfig/) for the Goodstate workspace.

## Installation

The package is private. Add it to a workspace package:

```json
{
	"devDependencies": {
		"@goodstate/typescript-config": "workspace:^"
	}
}
```

## Usage

```json
{
	"extends": "@goodstate/typescript-config/library.json"
}
```

| Config         | For          | Adds                                          |
| -------------- | ------------ | --------------------------------------------- |
| `base.json`    | All code     | ES2024, bundler resolution, strictness checks |
| `library.json` | Libraries    | `declaration`, `isolatedDeclarations`         |
| `dom.json`     | Browser code | The `DOM` lib                                 |
| `react.json`   | React code   | `dom.json` and `"jsx": "react-jsx"`           |
| `node.json`    | Node.js code | Node.js types                                 |

Combine a library config with an environment by listing both:

```json
{
	"extends": ["@goodstate/typescript-config/library.json", "@goodstate/typescript-config/react.json"]
}
```

`base.json` relies on TypeScript 6 or later, where `strict` is on by default. Override any option in your own `compilerOptions`, as the [`extends`](https://www.typescriptlang.org/tsconfig/#extends) docs describe.
