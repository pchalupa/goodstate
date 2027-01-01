import { describe, expect, it } from "vitest";

import { readTranscript } from "./transcript.ts";

const init = {
	type: "system",
	subtype: "init",
	tools: ["mcp__kanban__schema", "mcp__kanban__query", "mcp__kanban__mutate"],
	mcp_servers: [{ name: "kanban", status: "connected" }],
};

const call = (id: string, name: string, input: object) => ({
	type: "assistant",
	message: { model: "claude-opus-5-6", content: [{ type: "tool_use", id, name, input }] },
});

const answerTo = (id: string, content: unknown, isError = false) => ({
	type: "user",
	message: { content: [{ type: "tool_result", tool_use_id: id, content, is_error: isError }] },
});

const result = {
	type: "result",
	subtype: "success",
	is_error: false,
	duration_ms: 8_450,
	num_turns: 4,
	result: "Done.",
	structured_output: { changed: true, message: "Done." },
	total_cost_usd: 0.0375,
};

/** Writes events the way Claude Code prints them, one JSON object per line. */
const print = (...events: object[]) => events.map((event) => JSON.stringify(event)).join("\n");

describe("readTranscript", () => {
	it("pairs every tool call with its result", () => {
		const patch = [{ op: "remove", path: "/language" }];
		const { calls } = readTranscript(
			print(
				init,
				call("a", "mcp__kanban__query", { jsonpath: "$.language" }),
				answerTo("a", [{ type: "text", text: '{"nodes":[]}' }]),
				call("b", "mcp__kanban__mutate", { patch }),
				answerTo("b", "remove needs an element of an array", true),
				result,
			),
		);

		expect(calls).toStrictEqual([
			{ tool: "query", input: { jsonpath: "$.language" }, result: '{"nodes":[]}', refused: false },
			{ tool: "mutate", input: { patch }, result: "remove needs an element of an array", refused: true },
		]);
	});

	it("reads the answer, the model, the turns, the time and the cost", () => {
		const transcript = readTranscript(print(init, call("a", "mcp__kanban__schema", {}), answerTo("a", "{}"), result));

		expect(transcript).toMatchObject({
			answer: { changed: true, message: "Done." },
			models: ["claude-opus-5-6"],
			turns: 4,
			seconds: 8.45,
			costUsd: 0.0375,
			overBudget: false,
		});
		expect(transcript.error).toBeUndefined();
	});

	it("leaves out the call that hands in the final answer", () => {
		const { calls } = readTranscript(
			print(init, call("a", "StructuredOutput", { changed: true }), answerTo("a", "ok"), result),
		);

		expect(calls).toStrictEqual([]);
	});

	it("skips a line that isn't JSON and an event it doesn't know", () => {
		const output = ["Warning: something", print({ type: "rate_limit_event" }), "{ cut off", print(init, result)];

		expect(readTranscript(output.join("\n"))).toMatchObject({ calls: [], turns: 4 });
		expect(readTranscript(output.join("\n")).error).toBeUndefined();
	});

	it("reports a server that didn't connect", () => {
		const failed = { ...init, mcp_servers: [{ name: "kanban", status: "failed" }] };

		expect(readTranscript(print(failed, result)).error).toBe("the server is failed, not connected");
	});

	it("reports an agent that had other tools than ours, apart from the one that hands in its answer", () => {
		const alone = { ...init, tools: ["StructuredOutput", ...init.tools] };
		const armed = { ...init, tools: ["Bash", "Read", ...alone.tools] };

		expect(readTranscript(print(alone, result)).error).toBeUndefined();
		expect(readTranscript(print(armed, result)).error).toBe("the agent also had Bash, Read");
	});

	it("trusts the calls over the status, which can still be pending when Claude Code prints it", () => {
		const pending = { ...init, mcp_servers: [{ name: "kanban", status: "pending" }] };
		const output = print(pending, call("a", "mcp__kanban__schema", {}), answerTo("a", "{}"), result);

		expect(readTranscript(output).error).toBeUndefined();
	});

	it("reports an API error, which Claude Code calls a success", () => {
		const failed = { ...result, is_error: true, result: "API Error: 529 Overloaded" };

		expect(readTranscript(print(init, failed)).error).toBe("API Error: 529 Overloaded");
	});

	it("reports output that ends without a result", () => {
		expect(readTranscript(print(init)).error).toBe("ended without a result");
		expect(readTranscript("").error).toBe("ended without a result");
	});

	it("doesn't call it an error when the agent spent its budget or never gave an answer in the right form", () => {
		const spent = { type: "result", subtype: "error_max_budget_usd", is_error: true, total_cost_usd: 1.02 };
		const formless = { type: "result", subtype: "error_max_structured_output_retries", is_error: true };

		expect(readTranscript(print(init, spent))).toMatchObject({ overBudget: true, costUsd: 1.02 });
		expect(readTranscript(print(init, spent)).error).toBeUndefined();
		expect(readTranscript(print(init, formless)).error).toBeUndefined();
		expect(readTranscript(print(init, formless)).answer).toBeUndefined();
	});
});
