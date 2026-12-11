# @goodstate/entities

[Conflict-free replicated data types](https://crdt.tech/) that a store keeps its state in.

## Installation

```sh
npm install @goodstate/entities
```

## Usage

A conflict-free replicated data type (CRDT) is a value that several replicas can change independently and later merge into the same result. `LWWRegister` holds a single value and keeps the last write.

```ts
import { LWWRegister } from "@goodstate/entities/kinds/lww-register";

const local = new LWWRegister("draft");
const remote = new LWWRegister("published");

local.merge(remote);

local.current;
```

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

Assigning `current` makes the list hold exactly the items you pass, in that order, moving as few items as it can. Items you leave out are removed. They stay removed when replicas merge, and a removed key can't be added again. The order of items converges when replicas merge.

### Encoding and decoding

`Codec` turns any entity into a serializable form and back.

```ts
import type { Encoded } from "@goodstate/entities/codable";
import { Codec } from "@goodstate/entities/codec";
import { Entity } from "@goodstate/entities/entity";

const codec = new Codec();
const encoded: Encoded = codec.encode(todos);
const decoded: Entity = codec.decode(JSON.parse(JSON.stringify(encoded)));
```
