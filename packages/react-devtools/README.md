# @goodstate/react-devtools

Inspect live store state in a floating React panel. The button appears only in development or under browser automation.

## Installation

Use React 19 and React DOM 19.

```sh
npm install @goodstate/react-devtools
```

## Usage

In your app's existing `root.render` call, put `Devtools` beside `App`. Import your [store](https://github.com/pchalupa/goodstate/tree/main/packages/store#usage) from `store.ts`.

```tsx
import { Devtools } from "@goodstate/react-devtools";

import { store } from "./store";

root.render(
	<>
		<App />
		<Devtools store={store} />
	</>,
);
```

Click **DevTools** to open the store tree.
