import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

/** Name the agent knows our server by, the same as in the repository's `.mcp.json`. */
export const serverName = "kanban";

/** Start of every name Claude Code gives a tool of our server. */
export const toolPrefix = `mcp__${serverName}__`;

/** Tool Claude Code adds to hand in an answer in the form asked for. */
const answerTool = "StructuredOutput";

/** One call of one of our tools. */
export interface ToolCall {
	/** Name of the tool, without the prefix. */
	readonly tool: string;
	readonly input: unknown;
	/** Text the agent got back. */
	readonly result: string;
	/** Whether the server answered with an error. */
	readonly refused: boolean;
}

/** What Claude Code said about one run. */
export interface Transcript {
	readonly calls: readonly ToolCall[];
	/** The final answer, `undefined` when the agent gave none in the right form. */
	readonly answer: unknown;
	/** Models that wrote the agent's messages. */
	readonly models: readonly string[];
	readonly turns: number;
	readonly seconds: number;
	readonly costUsd: number;
	/** Whether the agent spent its whole budget. */
	readonly overBudget: boolean;
	/** Why the run says nothing about the agent, absent when it does. */
	readonly error?: string;
}

/** Endings that Claude Code marks as errors but that are the agent's own doing. */
const agentEndings = new Set<unknown>(["error_max_budget_usd", "error_max_structured_output_retries"]);

function numberOf(value: unknown): number {
	if (typeof value === "number") return value;

	return 0;
}

/** Reads what Claude Code prints with `--output-format stream-json`: one JSON event per line, others are skipped. */
export function readTranscript(output: string): Transcript {
	const calls = new Map<unknown, ToolCall>();
	const models = new Set<string>();
	let init: Record<string, unknown> = {};
	let result: Record<string, unknown> | undefined;

	for (const line of output.split("\n")) {
		let event: unknown;

		try {
			event = JSON.parse(line);
		} catch {
			event = undefined;
		}

		if (isObject(event)) {
			if (event.type === "result") result = event;
			else if (event.type === "system" && event.subtype === "init") init = event;

			if (isObject(event.message) && isArray(event.message.content)) {
				const { model, content } = event.message;

				if (isString(model) && model !== "<synthetic>") models.add(model);

				for (const block of content.filter(isObject)) {
					const call = calls.get(block.tool_use_id);

					if (block.type === "tool_use" && isString(block.name) && block.name.startsWith(toolPrefix)) {
						const tool = block.name.slice(toolPrefix.length);

						calls.set(block.id, { tool, input: block.input, result: "", refused: false });
					} else if (block.type === "tool_result" && call) {
						let text = block.content;

						if (isArray(text)) {
							text = text
								.map((part) => isObject(part) && part.text)
								.filter(isString)
								.join("\n");
						}

						calls.set(block.tool_use_id, { ...call, result: String(text ?? ""), refused: block.is_error === true });
					}
				}
			}
		}
	}

	const transcript = {
		calls: [...calls.values()],
		answer: result?.structured_output,
		models: [...models],
		turns: numberOf(result?.num_turns),
		seconds: numberOf(result?.duration_ms) / 1_000,
		costUsd: numberOf(result?.total_cost_usd),
		overBudget: result?.subtype === "error_max_budget_usd",
	};
	const { mcp_servers: servers, tools } = init;

	if (isArray(servers) && calls.size === 0) {
		const status = servers.filter(isObject).find(({ name }) => name === serverName)?.status;

		if (status !== "connected") return { ...transcript, error: `the server is ${status}, not connected` };
	}

	if (isArray(tools)) {
		const others = tools.map(String).filter((name) => !name.startsWith(toolPrefix) && name !== answerTool);

		if (others.length > 0) return { ...transcript, error: `the agent also had ${others.join(", ")}` };
	}

	if (result) {
		if (result.is_error === true && !agentEndings.has(result.subtype)) {
			return { ...transcript, error: String(result.result ?? result.subtype) };
		}

		return transcript;
	}

	return { ...transcript, error: "ended without a result" };
}
