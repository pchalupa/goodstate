import type { PlaygroundContext } from "./context/playground-context";

/** An element in the playground that binds again to each context its playground provides. */
export abstract class ContextElement extends HTMLElement {
	private binding = new AbortController();

	/** Binds the element to `context`, in place of the one before. */
	public bindContext(context: PlaygroundContext): void {
		this.binding.abort();
		this.binding = new AbortController();
		this.bind(context, this.binding.signal);
	}

	public disconnectedCallback(): void {
		this.binding.abort();
	}

	/** Connects the element to `context` until `signal` aborts. */
	protected abstract bind(context: PlaygroundContext, signal: AbortSignal): void;
}
