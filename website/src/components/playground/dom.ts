import type { Unsubscribe } from "@goodstate/observable/observable";

/** Finds the element `selector` matches under `root` and checks that it is a `kind`. */
export function queryElement<Kind extends Element>(
	root: ParentNode,
	selector: string,
	kind: new (...args: never[]) => Kind,
): Kind {
	const element = root.querySelector(selector);

	if (!(element instanceof kind)) throw new TypeError(`The playground is missing ${selector}.`);

	return element;
}

/** Clones the first element of `template` and checks that it is a `kind`. */
export function cloneTemplate<Kind extends Element>(
	template: HTMLTemplateElement,
	kind: new (...args: never[]) => Kind,
): Kind {
	const element = template.content.firstElementChild?.cloneNode(true);

	if (!(element instanceof kind)) throw new TypeError("The playground template holds the wrong element.");

	return element;
}

/** Ends every subscription once `signal` aborts. */
export function unsubscribeOnAbort(signal: AbortSignal, subscriptions: readonly Unsubscribe[]): void {
	signal.addEventListener(
		"abort",
		() => {
			for (const unsubscribe of subscriptions) unsubscribe();
		},
		{ once: true },
	);
}
