# @goodstate/observable

Observer and delegate primitives for change notification.

## Installation

```sh
npm install @goodstate/observable
```

## Usage

`Observable` notifies every subscribed observer. `subscribe` returns a function that unsubscribes.

```ts
import { Observable } from "@goodstate/observable/observable";

const changes = new Observable<[string]>();

const unsubscribe = changes.subscribe((value) => console.log(value));

changes.notify("changed");
unsubscribe();
```

Pass a `signal` to unsubscribe when it aborts, so one `AbortController` can clean up several subscriptions and event listeners together.

```ts
const controller = new AbortController();

changes.subscribe((value) => console.log(value), { signal: controller.signal });
addEventListener("online", () => changes.notify("online"), { signal: controller.signal });

controller.abort(); // removes both
```

Use `once` to receive only the next notification. It returns a function you can call to cancel before that notification.

```ts
changes.once((value) => console.log(value));

changes.notify("first"); // logs "first"
changes.notify("second"); // no output
```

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
