# @goodstate/cache

Cache a value computed on demand.

| Value                             | Use                  |
| --------------------------------- | -------------------- |
| Inputs can change                 | `InvalidatableCache` |
| Keep the first result permanently | `Lazy`               |

## Installation

```sh
npm install @goodstate/cache
```

## Invalidate a cached result

```ts
import { InvalidatableCache } from "@goodstate/cache/invalidatable-cache";

const prices = [3, 5, 8];
const cachedTotal = new InvalidatableCache<number>();
const total = () => prices.reduce((sum, price) => sum + price, 0);

console.log(cachedTotal.ensure(total));
prices.push(13);
cachedTotal.invalidate();
console.log(cachedTotal.ensure(total));
```

This prints `16` then `29`. Pass the loader on each call. `ensure` runs it only on a cache miss. Invalidate where you change the inputs.

## Compute once

```ts
import { Lazy } from "@goodstate/cache/lazy";

const replicaId = new Lazy(() => crypto.randomUUID());

console.log(replicaId.ensure() === replicaId.ensure());
```

This prints `true`. Both caches keep falsy results, including `undefined` and `null`.
