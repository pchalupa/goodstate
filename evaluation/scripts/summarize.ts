import { logger } from "../harness/logger.ts";
import { writeSummary } from "../harness/summary/write-summary.ts";

const folder = process.argv[2];

if (folder === undefined) {
	logger.error("Usage: pnpm summarize <run-folder>");
	process.exit(1);
}

const { markdown, html } = writeSummary(folder);

logger.info(`Wrote ${markdown}`);
logger.info(`Wrote ${html}`);
