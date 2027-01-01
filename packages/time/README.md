# @goodstate/time

Order edits across replicas with a [hybrid logical clock](https://cse.buffalo.edu/tech-reports/2014-04.pdf).

## Installation

```sh
npm install @goodstate/time
```

## Usage

```ts
import { Time } from "@goodstate/time";

const first = Time.now();
const second = Time.now();

console.log(second.isAfter(first));
console.log(first.compare(second) < 0);
```

Both checks print `true`. Times compare by wall clock, then counter, then replica ID.

## Storing and restoring times

```ts
const timestamp = first.toString();
const restored = Time.fromTimestamp(timestamp);
```

## Receiving remote times

Parsing a timestamp leaves the local clock unchanged. For every timestamp received from another replica, call `Time.receive` before the next local write.

```ts
const remote = Time.fromTimestamp(timestamp);

Time.receive(remote);
console.log(Time.now().isAfter(remote));
```

This prints `true` even when the local wall clock is behind.
