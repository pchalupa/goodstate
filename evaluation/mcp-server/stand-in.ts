import { readdirSync } from "node:fs";

const [, prompt] = process.argv.slice(2);

if (prompt === "crash") {
	process.stderr.write("Invalid API key\n");
	process.exit(3);
}

if (prompt === "hang") {
	process.stdout.write('{"type":"system","subtype":"init"}\n');
	setInterval(() => {}, 1_000);
} else {
	const seen = { args: process.argv.slice(2), env: process.env, files: readdirSync("."), folder: process.cwd() };

	process.stdout.write(`${JSON.stringify(seen)}\n`);

	if (prompt === "fail with a result") process.exit(1);
}
