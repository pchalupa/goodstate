import type { ShapingProxy } from "./shaping-proxy.ts";

/** Resolves once no bytes have passed through `proxy` in either direction for `quietMs`, so a `reset()` flushes nothing, and rejects after `maxWaitMs`. */
export function waitForQuiet(proxy: ShapingProxy, quietMs: number, maxWaitMs = 10_000): Promise<void> {
	return new Promise((resolve, reject) => {
		const timers: { quiet?: ReturnType<typeof setTimeout>; deadline?: ReturnType<typeof setTimeout> } = {};
		let stop = () => {};
		const settle = (outcome: () => void) => {
			stop();
			clearTimeout(timers.quiet);
			clearTimeout(timers.deadline);
			outcome();
		};
		const restart = () => {
			clearTimeout(timers.quiet);
			timers.quiet = setTimeout(() => settle(resolve), quietMs);
		};

		timers.deadline = setTimeout(
			() => settle(() => reject(new Error(`Proxy traffic did not go quiet for ${quietMs} ms within ${maxWaitMs} ms`))),
			maxWaitMs,
		);
		stop = proxy.onData(restart);
		restart();
	});
}
