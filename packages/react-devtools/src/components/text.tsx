import type { ReactNode } from "react";

import { css } from "../styles/css";

/** Props of text in the punctuation color. */
export interface TextProps {
	children: ReactNode;
}

/** Renders text in the punctuation color, such as the `: ` after a key or the length after an array. */
export function Text({ children }: TextProps): ReactNode {
	return <span className="text">{children}</span>;
}

css`
	.text {
		color: var(--gs-syntax-punctuation);
	}
`;
