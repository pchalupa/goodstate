import type { Delegatable } from "@goodstate/observable";

/** Receiver of an {@link EventStream}'s named events and its final close. */
export interface EventStreamDelegate<EventName extends string = string> {
	eventStreamDidReceive(event: EventName, data: unknown): void;
	/** Reports that the `EventSource` gave up and closed, so it won't reconnect by itself. */
	eventStreamDidClose(): void;
}

/** Wrapper around an `EventSource` that forwards the listed named events and its final close. */
export class EventStream<EventName extends string> implements Delegatable<EventStreamDelegate<EventName>> {
	public delegate?: EventStreamDelegate<EventName>;

	readonly #url: URL;
	readonly #events: readonly EventName[];
	#eventSource?: EventSource;

	constructor(url: URL, events: readonly EventName[]) {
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
