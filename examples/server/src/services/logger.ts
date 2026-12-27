import pino from "pino";
import pretty from "pino-pretty";

/** Pino logger that pretty-prints at the `LOG_LEVEL` level, `info` when unset. */
export const logger = pino(
	{ level: process.env.LOG_LEVEL ?? "info" },
	pretty({
		translateTime: "SYS:standard",
		ignore: "pid,hostname",
	}),
);
