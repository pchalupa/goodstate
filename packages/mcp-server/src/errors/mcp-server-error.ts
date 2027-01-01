/** Messages are written for the agent, which reads them as the tool's result. */
export class McpServerError extends Error {
	public override readonly name: string = "McpServerError";

	public static is<Instance>(this: abstract new (...args: never) => Instance, value: unknown): value is Instance {
		return value instanceof this;
	}
}
