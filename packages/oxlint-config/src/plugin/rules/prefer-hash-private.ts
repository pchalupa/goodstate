import { defineRule, type ESTree, type Rule } from "@oxlint/plugins";

type Member =
	| ESTree.AccessorProperty
	| ESTree.MethodDefinition
	| ESTree.PropertyDefinition
	| ESTree.TSParameterProperty;

/** Reports the TypeScript `private` modifier, because `#private` members are private at runtime too. */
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
