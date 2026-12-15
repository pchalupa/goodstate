# @goodstate/guards

Runtime type guards.

## Installation

```sh
npm install @goodstate/guards
```

## Usage

`is*` functions narrow a value in a condition. `assert*` functions throw an `AssertionFailedError` with an optional message when the value doesn't match. It extends `GuardError`, the base class of every `@goodstate/guards` error.

```ts
import { assertString } from "@goodstate/guards/assert-string";
import { isPlainObject } from "@goodstate/guards/is-plain-object";

const value: unknown = JSON.parse(input);

if (isPlainObject(value)) {
	assertString(value.name, "Expected a name.");
}
```

Import the errors to catch them:

```ts
import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";

try {
	assertString(value);
} catch (error) {
	if (error instanceof AssertionFailedError) report(error);
}
```
