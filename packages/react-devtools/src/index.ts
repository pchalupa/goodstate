import { createElement, type ReactNode, StrictMode, lazy, Suspense } from "react";

import type { DevtoolsProps } from "./devtools";

export type { Inspectable } from "./inspectable";

declare const process: { env: { NODE_ENV?: string } };

const LazyDevtools = lazy(() => import("./devtools"));

/**
 * Renders a floating panel with the store's live state, only in development or under browser automation.
 *
 * Keep it in production code: there it renders nothing and never loads the panel.
 *
 * @example
 * import { Devtools } from "@goodstate/react-devtools";
 *
 * root.render(
 * 	<>
 * 		<App />
 * 		<Devtools store={store} />
 * 	</>,
 * );
 */
export function Devtools(props: DevtoolsProps): ReactNode {
	const isDevelopment = process.env.NODE_ENV === "development";
	const isAutomation = typeof navigator !== "undefined" && navigator.webdriver === true;

	if (isDevelopment || isAutomation) {
		return createElement(
			StrictMode,
			null,
			createElement(Suspense, { fallback: null }, createElement(LazyDevtools, props)),
		);
	}
}
