import { createElement, type ReactNode, StrictMode, lazy, Suspense } from "react";

import type { DevtoolsProps } from "./devtools";

export type { Inspectable } from "./inspectable";

declare const process: { env: { NODE_ENV?: string } };

const LazyDevtools = lazy(() => import("./devtools"));

/**
 * Shows live store state in a floating panel during development or browser automation.
 *
 * @example
 * import { Devtools } from "@goodstate/react-devtools";
 *
 * function App() {
 * 	return <Devtools store={store} />;
 * }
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
