import { isArray } from "@goodstate/guards/is-array";
import { isObject } from "@goodstate/guards/is-object";
import { isString } from "@goodstate/guards/is-string";

/** Same name as in the repository's `.mcp.json`. */
export const serverName = "kanban";

export const toolPrefix = `mcp__${serverName}__`;

/** Claude Code adds this tool for the final answer. */
const answerTool = "StructuredOutput";

export interface ToolCall {
	/** Without the prefix. */
	readonly tool: string;
	readonly input: unknown;
	readonly result: string;
	readonly refused: boolean;
}

export interface Transcript {
	readonly calls: readonly ToolCall[];
	/** `undefined` when the agent gave none in the right form. */
	readonly answer: unknown;
	/** Models that wrote the agent's messages. */
	readonly models: readonly string[];
	readonly turns: number;
	readonly seconds: number;
	readonly costUsd: number;
	readonly overBudget: boolean;
	/** Set when the run says nothing about the agent. */
	readonly error?: string;
}

/** Endings that Claude Code marks as errors but that are the agent's own doing. */
const agentEndings = new Set<unknown>(["error_max_budget_usd", "error_max_structured_output_retries"]);

function numberOf(value: unknown): number {
	if (typeof value === "number") return value;

	return 0;
}

/** Reads the output of `--output-format stream-json` and skips lines that aren't JSON. */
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
