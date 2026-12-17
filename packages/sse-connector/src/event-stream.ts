import type { Delegatable } from "@goodstate/observable";

export interface EventStreamDelegate {
	eventStreamDidReceive(event: string, data: unknown): void;
	eventStreamDidClose(): void;
}

/** Forwards the listed named events of an `EventSource` and its final close. */
export class EventStream implements Delegatable<EventStreamDelegate> {
	private readonly url: URL;
	private readonly events: readonly string[];
	private eventSource?: EventSource;
	public delegate?: EventStreamDelegate;

	constructor(url: URL, events: readonly string[]) {
		this.url = url;
		this.events = events;
	}

	public open(): void {
		const eventSource = new EventSource(this.url);

		this.eventSource = eventSource;

		for (const name of this.events) {
			eventSource.addEventListener(name, (event) => this.delegate?.eventStreamDidReceive(name, dataOf(event)));
		}

		eventSource.onerror = () => {
			if (eventSource.readyState === EventSource.CLOSED) this.delegate?.eventStreamDidClose();
		};
	}

	public close(): void {
		this.eventSource?.close();
	}
}

/** Reads a named event's data, which Node's `EventSource` types as a plain `Event`. */
function dataOf(event: Event): unknown {
	if (event instanceof MessageEvent) return event.data;
}
