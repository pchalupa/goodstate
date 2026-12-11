"""TypeScript lexer that colours function calls and keeps them out of the type colour."""

from pygments.lexers.javascript import JavascriptLexer, TypeScriptLexer as PygmentsTypeScriptLexer
from pygments.token import Name

PRIMITIVE_TYPE = r"\b(string|boolean|number)\b"
TYPE_ANNOTATION = r"([\w?.$]+)(\s*)(:)(\s*)([\w?.$]+)"
NOT_CALL = r"(?![\w?.$]*\s*\()"
KEYWORDS = r"(?:if|for|while|switch|catch|return|function|typeof|new|await|async|super|import|void|delete|in|of)"
FUNCTION_CALL = (r"(?<![\w$])(?!" + KEYWORDS + r"\b)[A-Za-z_$][\w$]*(?=\s*\()", Name.Function)


def adjust(rules):
    adjusted = []
    for rule in rules:
        if isinstance(rule, tuple) and rule[0] == PRIMITIVE_TYPE:
            continue
        if isinstance(rule, tuple) and rule[0] == TYPE_ANNOTATION:
            rule = (TYPE_ANNOTATION + NOT_CALL,) + rule[1:]
        adjusted.append(rule)
    return adjusted


class TypeScriptLexer(JavascriptLexer):
    name = "TypeScript"
    aliases = ["ts", "typescript"]
    filenames = ["*.ts", "*.mts", "*.cts"]
    tokens = {state: adjust(rules) for state, rules in PygmentsTypeScriptLexer.tokens.items()}
    tokens["root"] = [FUNCTION_CALL] + tokens["root"]
