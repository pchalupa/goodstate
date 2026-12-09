import type { Delegatable } from "@goodstate/observable";

export interface EventStreamDelegate {
	eventStreamDidReceive(data: unknown): void;
	eventStreamDidReconnect(): void;
	eventStreamDidFail(error: unknown): void;
	eventStreamDidClose(): void;
}

export class EventStream implements Delegatable<EventStreamDelegate> {
	private readonly url: URL;
	private readonly event: string;
	private eventSource?: EventSource;
	public delegate?: EventStreamDelegate;

	constructor(url: URL, event: string) {
		this.url = url;
		this.event = event;
	}

	public async open(signal: AbortSignal): Promise<void> {
		const eventSource = new EventSource(this.url);

		this.eventSource = eventSource;

		await new Promise<void>((resolve, reject) => {
			signal.addEventListener("abort", () => reject(signal.reason), { once: true });

			eventSource.addEventListener(
				this.event,
				(event) => {
					try {
						this.delegate?.eventStreamDidReceive(dataOf(event));
						resolve();
					} catch (error) {
						reject(error);
					}
				},
				{ once: true },
			);
			eventSource.onerror = () => {
				if (eventSource.readyState === EventSource.CLOSED) reject(new Error(`Failed to subscribe to ${this.url}`));
			};
		});

		eventSource.onopen = () => this.delegate?.eventStreamDidReconnect();
		eventSource.addEventListener(this.event, (event) => {
			try {
				this.delegate?.eventStreamDidReceive(dataOf(event));
			} catch (error) {
				this.delegate?.eventStreamDidFail(error);
			}
		});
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
