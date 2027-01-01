# @goodstate/entities

Build replicated values, maps and ordered lists with [conflict-free replicated data types](https://crdt.tech/) (CRDTs).

## Installation

```sh
npm install @goodstate/entities
```

## Usage

Give both replicas of a register the same key. `LWWRegister` keeps the write with the later timestamp.

```ts
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";

const local = new LWWRegister("draft", "status");
const remote = new LWWRegister("published", "status");

local.merge(remote);
console.log(local.current);
```

This prints `"published"`. Both registers now hold that value.

### Composing entities

`GMap` is a grow-only map of named entities whose fields merge by name, and `RGA` holds an ordered list of them.

```ts
import { GMap } from "@goodstate/entities/kinds/g-map";
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";
import { RGA } from "@goodstate/entities/kinds/rga";

const todos = new RGA([new GMap({ title: new LWWRegister("Write README") })]);

const [write] = todos.current;
const review = new GMap({ title: new LWWRegister("Review") });
const publish = new GMap({ title: new LWWRegister("Publish") });

todos.current = [write, review, publish];
todos.current = [publish, write];
```

Assign `current` to reorder the list. The last assignment moves `publish` first and removes `review`. Replicas agree on the order after merging. Removed keys stay removed and cannot be reused.

### Encoding and decoding

`Codec` converts entities to JSON-compatible data and back. Merge a decoded copy because merging can change both inputs.

```ts
import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import type { Entity } from "@goodstate/entities/entity";

const codec = new Codec();
const encoded: Encoded = codec.encode(todos);
const decoded: Entity = codec.decode(JSON.parse(JSON.stringify(encoded)));
```
