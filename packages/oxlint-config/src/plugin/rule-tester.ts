import { RuleTester } from "oxlint/plugins-dev";
import { describe, it } from "vitest";

RuleTester.describe = describe;
RuleTester.it = it;

/** Runs rule tests as Vitest suites and parses their code as TypeScript. */
export const ruleTester = new RuleTester({ languageOptions: { parserOptions: { lang: "ts" } } });
