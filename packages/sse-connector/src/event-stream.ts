import type { Delegatable } from "@goodstate/observable";

export interface EventStreamDelegate {
	eventStreamDidReceive(event: string, data: unknown): void;
	eventStreamDidClose(): void;
}

/** Forwards the listed named events of an `EventSource` and its final close. */
export class EventStream implements Delegatable<EventStreamDelegate> {
	public delegate?: EventStreamDelegate;

	readonly #url: URL;
	readonly #events: readonly string[];
	#eventSource?: EventSource;

	constructor(url: URL, events: readonly string[]) {
		this.#url = url;
		this.#events = events;
	}

	public open(): void {
		const eventSource = new EventSource(this.#url);

		this.#eventSource = eventSource;

		for (const name of this.#events) {
			eventSource.addEventListener(name, (event) => {
				if (event instanceof MessageEvent) this.delegate?.eventStreamDidReceive(name, event.data);
			});
		}

		eventSource.onerror = () => {
			if (eventSource.readyState === EventSource.CLOSED) this.delegate?.eventStreamDidClose();
		};
	}

	public close(): void {
		this.#eventSource?.close();
	}
}
