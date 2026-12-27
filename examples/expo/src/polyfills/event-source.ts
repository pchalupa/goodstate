import UnderlyingEventSource from "react-native-sse";

/** Event that carries an event stream message's `data`, as the WHATWG `MessageEvent` does. */
export class MessageEvent extends Event {
	public readonly data: unknown;

	constructor(type: string, init?: { data?: unknown }) {
		super(type);
		this.data = init?.data;
	}
}

/** WHATWG-shaped `EventSource` that closes on any error instead of retrying, built on `react-native-sse`. */
export class EventSource extends EventTarget {
	public static readonly CONNECTING = 0;
	public static readonly OPEN = 1;
	public static readonly CLOSED = 2;
	public readonly CONNECTING = EventSource.CONNECTING;
	public readonly OPEN = EventSource.OPEN;
	public readonly CLOSED = EventSource.CLOSED;
	public readonly url: string;
	public readonly withCredentials = false;
	public readyState: number = EventSource.CONNECTING;
	public onopen: ((event: Event) => void) | null = null;
	public onmessage: ((event: Event) => void) | null = null;
	public onerror: ((event: Event) => void) | null = null;
	private readonly source: UnderlyingEventSource<string>;
	private readonly forwardedTypes = new Set<string>(["open", "error"]);
	private closed = false;

	constructor(url: string | URL) {
		super();
		this.url = url.toString();
		this.source = new UnderlyingEventSource<string>(this.url);
		this.source.addEventListener("open", () => {
			this.readyState = EventSource.OPEN;
			this.emit(new Event("open"));
		});
		this.source.addEventListener("error", () => {
			this.readyState = EventSource.CLOSED;
			this.source.close();
			this.emit(new Event("error"));
		});
		this.forward("message");
	}

	public override addEventListener(
		type: string,
		listener: EventListenerOrEventListenerObject | null,
		options?: AddEventListenerOptions | boolean,
	): void {
		this.forward(type);
		super.addEventListener(type, listener, options);
	}

	public close(): void {
		this.closed = true;
		this.readyState = EventSource.CLOSED;
		this.source.close();
	}

	private forward(type: string): void {
		if (this.forwardedTypes.has(type)) return;

		this.forwardedTypes.add(type);
		this.source.addEventListener(type, (event) => this.emit(new MessageEvent(type, { data: event.data })));
	}

	/** Dispatches `event` in its own task, as browsers do, so listeners added after one event still receive the next. */
	private emit(event: Event): void {
		setTimeout(() => {
			if (this.closed) return;

			this.dispatchEvent(event);

			if (event.type === "open") this.onopen?.(event);
			else if (event.type === "error") this.onerror?.(event);
			else if (event.type === "message") this.onmessage?.(event);
		}, 0);
	}
}
