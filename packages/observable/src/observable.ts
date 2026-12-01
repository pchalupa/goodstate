export type Observer<Arguments extends unknown[] = []> = (...args: Arguments) => void;

export type Unsubscribe = () => void;

/**
 * Synchronous publish and subscribe for any number of observers.
 *
 * @example
 * const changes = new Observable<[state: string]>();
 * const unsubscribe = changes.subscribe((state) => console.log(state));
 *
 * changes.notify("connected"); // logs "connected"
 * unsubscribe();
 */
export class Observable<Arguments extends unknown[] = []> {
	private observers = new Set<Observer<Arguments>>();

	/** Every call adds a separate subscription, and aborting `signal` unsubscribes it */
	public subscribe(observer: Observer<Arguments>, { signal }: { signal?: AbortSignal } = {}): Unsubscribe {
		const subscription: Observer<Arguments> = (...args) => observer(...args);
		const unsubscribe = () => {
			signal?.removeEventListener("abort", unsubscribe);
			this.observers.delete(subscription);
		};

		if (!signal?.aborted) {
			this.observers.add(subscription);
			signal?.addEventListener("abort", unsubscribe, { once: true });
		}

		return unsubscribe;
	}

	/** Subscribes an observer to the next notification only and returns a function to cancel it. */
	public once(observer: Observer<Arguments>): Unsubscribe {
		const unsubscribe = this.subscribe((...args) => {
			unsubscribe();
			observer(...args);
		});

		return unsubscribe;
	}

	/** Calls every observer, then rethrows the first error any of them threw */
	public notify(...args: Arguments): void {
		const errors: unknown[] = [];

		for (const observer of this.observers) {
			try {
				observer(...args);
			} catch (error) {
				errors.push(error);
			}
		}

		if (errors.length > 0) throw errors[0];
	}
}
