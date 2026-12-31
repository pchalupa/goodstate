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

const changeObservable = new Observable<[string]>();

const unsubscribe = changeObservable.subscribe((value) => console.log(value));

changeObservable.notify("changed");
unsubscribe();
```

Pass a `signal` to unsubscribe when it aborts, so one `AbortController` can clean up several subscriptions and event listeners together.

```ts
const controller = new AbortController();

changeObservable.subscribe((value) => console.log(value), { signal: controller.signal });
addEventListener("online", () => changeObservable.notify("online"), { signal: controller.signal });

controller.abort(); // removes both
```

Use `once` to receive only the next notification. It returns a function you can call to cancel before that notification.

```ts
changeObservable.once((value) => console.log(value));

changeObservable.notify("first"); // logs "first"
changeObservable.notify("second"); // no output
```

### Notification queues

`NotificationQueue` holds items until you flush it, then notifies about them in one call. Use it when one operation changes several things and observers should hear about it once, after the operation ends.

```ts
import { NotificationQueue } from "@goodstate/observable/notification-queue";
import { Observable } from "@goodstate/observable/observable";

const fieldChangeObservable = new Observable<[fields: readonly string[]]>();
const fieldChangeQueue = new NotificationQueue<string>((fields) => fieldChangeObservable.notify(fields));

fieldChangeObservable.subscribe((fields) => console.log(fields));

fieldChangeQueue.enqueue("title");
fieldChangeQueue.enqueue("done");
fieldChangeQueue.enqueue("title");
fieldChangeQueue.flush(); // logs ["title", "done"]
```

An item enqueued more than once appears once in the notification, and a flush with no items doesn't notify. Items are compared the way a `Set` compares them, so two objects with the same content are two items.

The queue never flushes on its own and keeps its items until you flush it. Call `flush` where the operation ends, in a `finally` block, so observers also hear about the changes of an operation that threw. If you skip the flush, those items go out with the next one.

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
