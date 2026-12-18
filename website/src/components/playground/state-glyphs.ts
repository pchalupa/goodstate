import type { SyncEngine } from "@goodstate/sync-engine";

/** Glyph shown for each engine state, as the visual guidelines define it. */
export const stateGlyphs = {
	idle: "○",
	connecting: "◆",
	connected: "●",
	disconnected: "◐",
	disposed: "■",
} satisfies Record<SyncEngine["state"], string>;
