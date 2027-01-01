/**
 * Receives each notification synchronously.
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
 * Stops future notifications for one subscription.
 *
 * @example
 * import { Observable, type Unsubscribe } from "@goodstate/observable/observable";
 *
 * const changeObservable = new Observable();
 * const unsubscribe: Unsubscribe = changeObservable.subscribe(() => console.log("changed"));
 * unsubscribe();
 * changeObservable.notify(); // No output.
 */
export type Unsubscribe = () => void;

/**
 * Notifies subscribers synchronously.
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
	 * Calls the observer until the subscription ends or its signal aborts.
	 *
	 * Duplicate subscriptions fire separately. An already aborted signal skips registration.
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
	 * Listens once. Call the returned function to cancel before the next notification.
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

	/** Runs all observers before rethrowing the first error. */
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
