import { randomUUID } from "expo-crypto";

import { EventSource, MessageEvent } from "./event-source";

provide(globalThis, "EventSource", EventSource);
provide(globalThis, "MessageEvent", MessageEvent);
provide(globalThis, "crypto", {});
provide(globalThis.crypto, "randomUUID", randomUUID);

/** Defines `name` on `target` unless the runtime already provides it. */
function provide(target: object, name: string, value: unknown): void {
	if (name in target) return;

	Object.defineProperty(target, name, { value, configurable: true, writable: true });
}
