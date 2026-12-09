import type { SyncEngine } from "@goodstate/sync-engine";

/** Delays of `reconnectWithBackoff` in milliseconds. */
export interface BackoffOptions {
	initialDelay?: number;
	maxDelay?: number;
}

/**
 * Reconnects an engine that disconnects or reports an error while connected, after a jittered delay that doubles with
 * each failure. The delay starts over once a connection stays up for `maxDelay` without an error.
 */
export function reconnectWithBackoff(
	engine: SyncEngine,
	{ initialDelay = 1_000, maxDelay = 30_000 }: BackoffOptions = {},
): () => void {
	let failures = 0;
	let pending: ReturnType<typeof setTimeout> | undefined;
	let settling: ReturnType<typeof setTimeout> | undefined;

	const cancel = () => {
		clearTimeout(pending);
		clearTimeout(settling);
		pending = undefined;
	};

	const schedule = () => {
		clearTimeout(settling);

		if (pending === undefined) {
			const ceiling = Math.min(maxDelay, initialDelay * 2 ** failures);

			failures += 1;
			pending = setTimeout(
				() => {
					pending = undefined;
					engine.reconnect();
				},
				ceiling / 2 + (Math.random() * ceiling) / 2,
			);
		}
	};

	const unsubscribeFromState = engine.onStateChange((state) => {
		if (state === "connecting") cancel();

		if (state === "connected") {
			settling = setTimeout(() => {
				failures = 0;
			}, maxDelay);
		}

		if (state === "disconnected") schedule();
	});
	const unsubscribeFromErrors = engine.onError(() => {
		if (engine.connected) schedule();
	});

	return () => {
		cancel();
		unsubscribeFromState();
		unsubscribeFromErrors();
	};
}
