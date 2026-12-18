import pino from "pino";
import pretty from "pino-pretty";

/** The harness logger, pretty-printed to stdout. */
export const logger = pino(
	{ level: process.env.LOG_LEVEL ?? "info" },
	pretty({
		translateTime: "SYS:standard",
		ignore: "pid,hostname",
		sync: true,
	}),
);
