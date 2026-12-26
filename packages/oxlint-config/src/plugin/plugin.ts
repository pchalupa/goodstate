import { definePlugin } from "@oxlint/plugins";

import { noStaticPrivateThroughThis } from "./rules/no-static-private-through-this.ts";
import { preferHashPrivate } from "./rules/prefer-hash-private.ts";

/** Oxlint rules for the Goodstate repository. */
export default definePlugin({
	meta: { name: "goodstate" },
	rules: {
		"no-static-private-through-this": noStaticPrivateThroughThis,
		"prefer-hash-private": preferHashPrivate,
	},
});
