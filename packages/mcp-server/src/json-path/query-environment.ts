import { isString } from "@goodstate/guards/is-string";
import { type FilterFunction, jsonpath, JSONPathEnvironment, JSONPathError } from "json-p3";

/** JSONPath as RFC 9535 defines it, but a pattern that `match` or `search` can't use is an error, not a mismatch. */
export class QueryEnvironment extends JSONPathEnvironment {
	protected override setupFilterFunctions(): void {
		super.setupFilterFunctions();

		const filters: Record<string, FilterFunction> = { match: new jsonpath.Match(), search: new jsonpath.Search() };
		const strict = new jsonpath.Search({ throwErrors: true });

		for (const [name, filter] of Object.entries(filters)) {
			this.functions[name] = {
				argTypes: filter.argTypes,
				returnType: filter.returnType,
				call: (value, pattern) => {
					if (isString(pattern)) {
						try {
							strict.call("", pattern);
						} catch {
							throw new JSONPathError(
								`${name}() can't use the pattern ${JSON.stringify(pattern)}. A pattern is an I-Regexp (RFC 9485), which has no flags and no \\b, \\d, \\s or \\w. To match either case, write both letters, as in [Rr]efund.`,
							);
						}
					}

					return filter.call(value, pattern);
				},
			};
		}
	}
}
