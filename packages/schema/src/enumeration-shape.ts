import { Shape } from "./shape";

/** Shape of one of a fixed list of string literals. */
export class EnumerationShape<Literals extends readonly [string, ...string[]]> extends Shape<Literals[number]> {
	public override readonly type = "enumeration" as const;

	public readonly literals: Literals;

	constructor(literals: Literals) {
		super();

		this.literals = literals;
	}

	public static override is(shape: unknown): shape is EnumerationShape<readonly [string, ...string[]]> {
		return shape instanceof EnumerationShape;
	}
}
