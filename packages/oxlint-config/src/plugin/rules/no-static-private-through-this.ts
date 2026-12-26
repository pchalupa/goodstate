import { defineRule, type ESTree, type Rule } from "@oxlint/plugins";

/** Reports `this.#member` in static methods, because it throws when a subclass calls the method. */
export const noStaticPrivateThroughThis: Rule = defineRule({
	meta: {
		type: "problem",
		docs: { description: "Reach static `#private` members through the class name instead of `this`." },
		messages: {
			noStaticPrivateThroughThis:
				"Reach static `#private` members through the class name, because `this.#member` throws when a subclass calls the method.",
		},
	},
	create(context) {
		return {
			MemberExpression(node) {
				if (node.object.type === "ThisExpression" && node.property.type === "PrivateIdentifier") {
					let child: ESTree.Node = node;
					let current: ESTree.Node | null = node.parent;

					while (
						current !== null &&
						current.type !== "FunctionExpression" &&
						current.type !== "FunctionDeclaration" &&
						current.type !== "StaticBlock" &&
						!(
							(current.type === "PropertyDefinition" || current.type === "AccessorProperty") &&
							!(current.computed && current.key === child)
						)
					) {
						child = current;
						current = current.parent;
					}

					if (
						current !== null &&
						(current.type === "FunctionExpression" || current.type === "FunctionDeclaration") &&
						current.parent.type === "MethodDefinition" &&
						current.parent.static
					) {
						context.report({ node, messageId: "noStaticPrivateThroughThis" });
					}
				}
			},
		};
	},
});
