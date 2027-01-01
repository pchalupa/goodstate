# @goodstate/observable

Notify subscribers of a change, or send an event to a single delegate.

## Installation

```sh
npm install @goodstate/observable
```

## Usage

`Observable` notifies every subscribed observer. `subscribe` returns a function that unsubscribes.

```ts
import { Observable } from "@goodstate/observable/observable";

const changeObservable = new Observable<[string]>();

const unsubscribe = changeObservable.subscribe((value) => console.log(value));

changeObservable.notify("changed");
unsubscribe();
```

### Cancel with a signal

One `AbortController` can remove a subscription and a browser event listener together.

```ts
const controller = new AbortController();

changeObservable.subscribe((value) => console.log(value), { signal: controller.signal });
addEventListener("online", () => changeObservable.notify("online"), { signal: controller.signal });

controller.abort();
```

### Listen once

`once` returns a function that cancels the subscription before the next notification.

```ts
changeObservable.once((value) => console.log(value));

changeObservable.notify("first");
changeObservable.notify("second");
```

Only `first` is logged.

### Delegates

`Delegatable` types an object that reports to a single delegate.

```ts
import type { Delegatable } from "@goodstate/observable";

interface TimerDelegate {
	timerDidFire(timer: Timer): void;
}

class Timer implements Delegatable<TimerDelegate> {
	public delegate?: TimerDelegate;

	public fire(): void {
		this.delegate?.timerDidFire(this);
	}
}
```
