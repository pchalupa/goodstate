/** Bindings from `wrangler.jsonc`. */
interface Env {
	readonly SERVER: { fetch(request: Request): Promise<Response> };
}

/** Passes `/sync` to the `goodstate-example-server` Worker, so the board reaches it on its own origin. */
export default {
	fetch(request: Request, env: Env): Promise<Response> {
		return env.SERVER.fetch(request);
	},
};
