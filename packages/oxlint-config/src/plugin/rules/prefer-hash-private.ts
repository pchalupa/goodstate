import { defineRule, type ESTree, type Rule } from "@oxlint/plugins";

type Member =
	| ESTree.AccessorProperty
	| ESTree.MethodDefinition
	| ESTree.PropertyDefinition
	| ESTree.TSParameterProperty;

/** Only `#private` enforces privacy at runtime. */
export const preferHashPrivate: Rule = defineRule({
	meta: {
		type: "suggestion",
		docs: { description: "Use `#private` members instead of the TypeScript `private` modifier." },
		messages: { preferHashPrivate: "Use a `#private` member instead of the `private` modifier." },
	},
	create(context) {
		const check = (node: Member) => {
			if (node.accessibility === "private") context.report({ node, messageId: "preferHashPrivate" });
		};

		return {
			AccessorProperty: check,
			PropertyDefinition: check,
			TSParameterProperty: check,
			MethodDefinition(node) {
				if (node.kind !== "constructor") check(node);
			},
		};
	},
});
