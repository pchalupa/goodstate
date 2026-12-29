# website

The site at https://goodstate.dev: the documentation and the JSON Schemas of the file formats. It is built with [Astro](https://astro.build) and [Starlight](https://starlight.astro.build) into static files.

## Development

- `pnpm dev` starts the Astro dev server.
- `pnpm build` builds the site into `dist`.
- `pnpm preview` builds the site and serves `dist` with `wrangler dev`, the way Cloudflare serves it.
- `pnpm run deploy` deploys `dist` with `wrangler deploy`.
- `pnpm test:e2e` runs the [Playwright](https://playwright.dev) tests in [`e2e`](e2e) against a dev server on port 3104, and `pnpm test:e2e:ui` opens them in Playwright's UI mode. Run `pnpm exec playwright install chromium` once to download the browser.

## Pages

Write pages in MDX under [`src/content/docs`](src/content/docs). Each file's path is its URL. Add its slug to the sidebar in [`astro.config.ts`](astro.config.ts) by hand. A broken internal link fails `pnpm build`.

Keep samples in [`src/samples`](src/samples), with a folder for each page and a subfolder for each step. Import each file with `?raw` and pass it to Starlight's `Code` component. This lets `pnpm ts:check` check the code the page shows.

When a file grows over several steps, show it in full at each step. Pass `ins={insertedLines(previous, current)}` to `Code` with the two raw imports so [`insertedLines`](src/inserted-lines.ts) marks the new lines. Test which steps only add lines.

Put each sample's tests next to it as `*.test.ts`. Run them with `pnpm test` from the repository root.

## Theme

[`src/styles/theme.css`](src/styles/theme.css) is the only custom CSS. It copies the color tokens it uses from [`docs/design/tokens.css`](../docs/design/tokens.css) and maps them onto Starlight's variables, so update both files when a color changes. It also loads the self-hosted [Fontsource](https://fontsource.org) packages for IBM Plex Sans, IBM Plex Mono and Michroma, the last only for page titles. See [`docs/design/VISUAL_GUIDELINES.md`](../docs/design/VISUAL_GUIDELINES.md) for the rules behind them.

[`public/social-preview.png`](public/social-preview.png) is a copy of [`docs/design/assets/social-preview.png`](../docs/design/assets/social-preview.png), the `og:image` of every page, so replace both when it changes.

## Schemas

[`src/pages/schemas/backup/[version].json.ts`](src/pages/schemas/backup/[version].json.ts) serves every schema of [`@goodstate/backup`](../packages/backup) verbatim, so the backup format is served at https://goodstate.dev/schemas/backup/v1.json. [`_headers`](public/_headers) allows cross-origin reads and caches schemas forever, because a published version never changes.

## Deployment

The `goodstate-website` Worker serves `dist` as [static assets](https://developers.cloudflare.com/workers/static-assets/) on the https://goodstate.dev [Custom Domain](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), with Starlight's `404.html` for unknown paths. It is deployed by [Workers Builds](https://developers.cloudflare.com/workers/ci-cd/builds/) with the root directory set to `website` and the build command `pnpm build`.

## Analytics

[`src/components/posthog.astro`](src/components/posthog.astro) adds [PostHog](https://posthog.com) in cookieless mode when the `POSTHOG_KEY` build variable is set.
