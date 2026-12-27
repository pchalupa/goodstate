import { isNull } from "@goodstate/guards/is-null";
import { isString } from "@goodstate/guards/is-string";
import type { ReactNode } from "react";

import { Text } from "../components/text";
import { css } from "../styles/css";

/** Props of a tree row with a primitive value. */
export interface TreeLeafProps {
	label: string;
	value: unknown;
	/** Depth in the tree, 1 at the top, for `aria-level` and indentation. */
	level: number;
}

/** Renders a row with a primitive value, strings quoted and colored by type. */
export function TreeLeaf({ label, value, level }: TreeLeafProps): ReactNode {
	const style: Record<string, number> = { "--level": level };
	const type = isNull(value) ? "null" : typeof value;
	const serializedValue = isString(value) ? JSON.stringify(value) : String(value);

	return (
		<button type="button" role="treeitem" className="tree-node" aria-level={level} style={style}>
			<span className="tree-node-caret" aria-hidden="true" />
			<span className="key">{label}</span>
			<Text>: </Text>
			<span className="value" data-type={type}>
				{serializedValue}
			</span>
		</button>
	);
}

css`
	.tree-node:not([aria-expanded]) {
		cursor: default;
	}
	.value[data-type="string"] {
		color: var(--gs-syntax-string);
	}
	.value[data-type="number"],
	.value[data-type="bigint"] {
		color: var(--gs-syntax-number);
	}
	.value[data-type="boolean"] {
		color: var(--gs-syntax-keyword);
	}
	.value[data-type="null"],
	.value[data-type="undefined"] {
		color: var(--gs-syntax-comment);
	}
`;
