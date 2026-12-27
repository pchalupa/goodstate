import type { Delegatable } from "@goodstate/observable";
import { Observable } from "@goodstate/observable/observable";

/** Connection state of a sync engine, which events move as {@link Session.transition} defines. */
export type SessionState = "idle" | "connecting" | "connected" | "disconnected" | "disposed";

/** Event that drives a {@link Session}: one of its method calls, or `succeed` or `fail` from an open attempt. */
export type SessionEvent = "connect" | "succeed" | "fail" | "drop" | "reopen" | "retry" | "dispose";

/** Receiver of a {@link Session}'s lifecycle, which opens and closes the actual connection. */
export interface SessionDelegate {
	/** Opens a connection: resolving connects the session and rejecting disconnects it, unless `signal` aborted first. */
	sessionWillOpen(signal: AbortSignal): Promise<void>;
	/** Reports that a connection ended, after its `signal` aborted. */
	sessionDidClose(): void;
	sessionDidConnect(): void;
}

/**
 * Connection state machine of a `SyncEngine` that ignores events the current state doesn't accept and queues events
 * dispatched during a state change.
 */
export class Session implements Delegatable<SessionDelegate> {
	public readonly changes: Observable<[SessionState]> = new Observable();
	public delegate?: SessionDelegate;
	private queue: SessionEvent[] = [];
	private currentState: SessionState = "idle";
	private controller?: AbortController;

	public get state(): SessionState {
		return this.currentState;
	}

	public get idle(): boolean {
		return this.currentState === "idle";
	}

	public get connecting(): boolean {
		return this.currentState === "connecting";
	}

	public get connected(): boolean {
		return this.currentState === "connected";
	}

	public get disconnected(): boolean {
		return this.currentState === "disconnected";
	}

	public get disposed(): boolean {
		return this.currentState === "disposed";
	}

	public connect(): void {
		this.dispatch("connect");
	}

	public dispose(): void {
		this.dispatch("dispose");
	}

	public drop(): void {
		this.dispatch("drop");
	}

	public reopen(): void {
		this.dispatch("reopen");
	}

	public retry(): void {
		this.dispatch("retry");
	}

	/** Asks the delegate to open a connection and dispatches its outcome, unless the attempt was aborted by then. */
	private open(): void {
		const controller = new AbortController();

		this.controller = controller;

		Promise.resolve(this.delegate?.sessionWillOpen(controller.signal))
			.then(() => controller.signal.aborted || this.dispatch("succeed"))
			.catch(() => controller.signal.aborted || this.dispatch("fail"));
	}

	/** Aborts the current connection's signal and reports the connection closed, if there is one. */
	private close(): void {
		if (this.controller) {
			this.controller.abort();
			this.controller = undefined;
			this.delegate?.sessionDidClose();
		}
	}

	/** Applies `event`, or queues it behind the event being applied. */
	private dispatch(event: SessionEvent): void {
		this.queue.push(event);

		if (this.queue.length <= 1) {
			try {
				for (const next of this.queue) {
					const from = this.state;
					const to = Session.transition(from, next);

					if (to !== from) {
						this.currentState = to;

						switch (to) {
							case "connecting":
								this.close();
								this.open();
								break;
							case "connected":
								this.delegate?.sessionDidConnect();
								break;
							default:
								this.close();
						}

						this.changes.notify(to);
					}
				}
			} finally {
				this.queue.length = 0;
			}
		}
	}

	/** Returns the state `event` moves `state` to, which is `state` itself when the event doesn't apply. */
	public static transition(state: SessionState, event: SessionEvent): SessionState {
		if (state === "disposed") return state;

		if (event === "dispose") return "disposed";

		switch (state) {
			case "idle":
				return event === "connect" ? "connecting" : state;
			case "connecting":
				if (event === "succeed") return "connected";

				if (event === "fail" || event === "drop") return "disconnected";

				return state;
			case "connected":
				if (event === "drop") return "disconnected";

				if (event === "reopen") return "connecting";

				return state;
			case "disconnected":
				return event === "retry" ? "connecting" : state;
		}
	}
}
