# @goodstate/guards

Use `is*` to narrow an unknown value in a branch and `assert*` to throw on a mismatch.

## Installation

```sh
npm install @goodstate/guards
```

## Usage

```ts
import { assertString } from "@goodstate/guards/assert-string";
import { isPlainObject } from "@goodstate/guards/is-plain-object";

const value: unknown = JSON.parse('{"name":"Ada"}');

if (isPlainObject(value)) {
	assertString(value.name, "Expected a name.");
	console.log(value.name.toUpperCase());
}
```

This prints `ADA`. If `name` is missing or has the wrong type, the assertion throws with your message.

## Catch an assertion failure

`AssertionFailedError` extends `GuardError`, the base class for this package's errors.

```ts
import { assertString } from "@goodstate/guards/assert-string";
import { AssertionFailedError } from "@goodstate/guards/errors/assertion-failed-error";

try {
	assertString(42);
} catch (error) {
	if (error instanceof AssertionFailedError) console.error(error.message);
	else throw error;
}
```
