import v1 from "@goodstate/backup/schemas/v1.json?raw";
import type { APIRoute, GetStaticPaths } from "astro";

const schemas: Readonly<Record<string, string>> = { v1 };

/** Lists a `/schemas/backup/<version>.json` page for every published backup format schema. */
export const getStaticPaths = (() =>
	Object.entries(schemas).map(([version, text]) => ({
		params: { version },
		props: { text },
	}))) satisfies GetStaticPaths;

/** Serves a backup format schema verbatim from `@goodstate/backup`. */
export const GET: APIRoute<{ text: string }> = ({ props }) =>
	new Response(props.text, { headers: { "Content-Type": "application/schema+json" } });
