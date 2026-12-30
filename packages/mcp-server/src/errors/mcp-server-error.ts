/** Base class of the errors a tool call fails with, whose messages are written for the agent. */
export class McpServerError extends Error {
	public override readonly name: string = "McpServerError";

	/** Checks whether a value is an instance of this error class or a subclass. */
	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
