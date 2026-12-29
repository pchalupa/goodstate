/**
 * Callback that receives the arguments of every notification it's subscribed to.
 *
 * @example
 * import type { Observer, Unsubscribe } from "@goodstate/observable/observable";
 *
 * interface Connection {
 * 	onStatusChange(observer: Observer<[status: "online" | "offline"]>): Unsubscribe;
 * }
 */
export type Observer<Arguments extends unknown[] = []> = (...args: Arguments) => void;

/**
 * Function that ends the subscription it was returned for.
 *
 * @example
 * import { Observable, type Unsubscribe } from "@goodstate/observable/observable";
 *
 * const changeObservable = new Observable();
 * const unsubscribe: Unsubscribe = changeObservable.subscribe(() => render());
 *
 * unsubscribe(); // render no longer runs on changes
 */
export type Unsubscribe = () => void;

/**
 * Synchronous publish and subscribe for any number of observers.
 *
 * @example
 * import { Observable } from "@goodstate/observable/observable";
 *
 * const stateChangeObservable = new Observable<[state: string]>();
 * const unsubscribe = stateChangeObservable.subscribe((state) => console.log(state));
 *
 * stateChangeObservable.notify("connected"); // logs "connected"
 * unsubscribe();
 */
export class Observable<Arguments extends unknown[] = []> {
	readonly #observers = new Set<Observer<Arguments>>();

	/**
	 * Calls `observer` on every notification until the returned function runs or `signal` aborts.
	 *
	 * Each call adds a separate subscription, so an observer subscribed twice is called twice. An already aborted
	 * `signal` subscribes nothing.
	 *
	 * @example
	 * const controller = new AbortController();
	 *
	 * stateChangeObservable.subscribe((state) => console.log(state), { signal: controller.signal });
	 * controller.abort(); // unsubscribes
	 */
	public subscribe(observer: Observer<Arguments>, { signal }: { signal?: AbortSignal } = {}): Unsubscribe {
		const subscription: Observer<Arguments> = (...args) => observer(...args);
		const unsubscribe = () => {
			signal?.removeEventListener("abort", unsubscribe);
			this.#observers.delete(subscription);
		};

		if (!signal?.aborted) {
			this.#observers.add(subscription);
			signal?.addEventListener("abort", unsubscribe, { once: true });
		}

		return unsubscribe;
	}

	/**
	 * Subscribes an observer to the next notification only and returns a function to cancel it.
	 *
	 * @example
	 * const next = new Promise<string>((resolve) => stateChangeObservable.once(resolve));
	 */
	public once(observer: Observer<Arguments>): Unsubscribe {
		const unsubscribe = this.subscribe((...args) => {
			unsubscribe();
			observer(...args);
		});

		return unsubscribe;
	}

	/** Calls every observer, then rethrows the first error any of them threw. */
	public notify(...args: Arguments): void {
		const errors: unknown[] = [];

		for (const observer of this.#observers) {
			try {
				observer(...args);
			} catch (error) {
				errors.push(error);
			}
		}

		if (errors.length > 0) throw errors[0];
	}
}
