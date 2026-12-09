import type { SyncEngine } from "@goodstate/sync-engine";

/** Delays of `retryWithBackoff` in milliseconds. */
export interface BackoffOptions {
	initialDelay?: number;
	maxDelay?: number;
}

/** Retries a disconnected engine after a jittered delay that doubles with each failed attempt until it connects. */
export function retryWithBackoff(
	engine: SyncEngine,
	{ initialDelay = 1_000, maxDelay = 30_000 }: BackoffOptions = {},
): () => void {
	let failedAttempts = 0;
	let timer: ReturnType<typeof setTimeout> | undefined;

	const unsubscribe = engine.onStateChange((state) => {
		clearTimeout(timer);

		if (state === "connected") failedAttempts = 0;

		if (state === "disconnected") {
			const ceiling = Math.min(maxDelay, initialDelay * 2 ** failedAttempts);

			failedAttempts += 1;
			timer = setTimeout(() => engine.retry(), ceiling / 2 + (Math.random() * ceiling) / 2);
		}
	});

	return () => {
		clearTimeout(timer);
		unsubscribe();
	};
}
