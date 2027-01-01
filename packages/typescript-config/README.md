# @goodstate/typescript-config

**Workspace only.** Choose a shared TypeScript preset for a Goodstate package.

| Preset                             | Use for      | Adds                                             |
| ---------------------------------- | ------------ | ------------------------------------------------ |
| [`base.json`](src/base.json)       | All code     | ES2024, bundler resolution and strictness checks |
| [`library.json`](src/library.json) | Libraries    | `declaration` and `isolatedDeclarations`         |
| [`dom.json`](src/dom.json)         | Browser code | `DOM` library                                    |
| [`react.json`](src/react.json)     | React        | `dom.json` and `react-jsx`                       |
| [`node.json`](src/node.json)       | Node.js      | Node.js types                                    |

## Combine presets

Use TypeScript 6 or later. The base preset relies on `strict` being enabled by default.

Add the private package to your workspace package's `package.json`.

```json
{
	"devDependencies": {
		"@goodstate/typescript-config": "workspace:^"
	}
}
```

Run `pnpm install`. For a React library, use both presets in `tsconfig.json`.

```json
{
	"extends": ["@goodstate/typescript-config/library.json", "@goodstate/typescript-config/react.json"]
}
```

Override inherited options in your own [`compilerOptions`](https://www.typescriptlang.org/tsconfig/#extends).
