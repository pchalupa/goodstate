# Goodstate website

[goodstate.dev](https://goodstate.dev) serves the documentation, playground and JSON Schemas with Astro and Starlight.

## Run locally

Run these commands from `website/` with Node.js 24+ and pnpm 12.31.0.

```sh
pnpm install
pnpm dev
```

Open the URL Astro prints. Edit a [page](src/content/docs) to see it reload. If Astro runs in the background, stop it with `pnpm exec astro dev stop`.

## Add a page

1. Write MDX in [`src/content/docs`](src/content/docs). The path determines the URL.
2. Put code in [`src/samples`](src/samples), grouped by page and step. Import each file with `?raw` and pass it to Starlight's `Code` component. Keep `*.test.ts` files beside the samples.
3. Add the page slug to the sidebar in [`astro.config.ts`](astro.config.ts).
4. Type-check samples and build the site. Broken internal links fail the build.

```sh
pnpm ts:check
pnpm build
```

Run sample tests with `pnpm test` from the **repository root**.

## Test in Chromium

Install Chromium once, then run [Playwright](e2e) from `website/`. The tests start their own server on port 3104.

```sh
pnpm exec playwright install chromium
pnpm test:e2e
```

Use `pnpm test:e2e:ui` for interactive mode.

## Where to make changes

| Change         | Files                                                                                                                                                                                                                                                                                   |
| -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Diagrams       | Inline SVG in [Astro components](src/diagrams) so colors follow the theme. Keep shared components in [`src/components`](src/components).                                                                                                                                                |
| Colors         | Update both [theme.css](src/styles/theme.css) and [tokens.md](../docs/design/tokens.md). Follow the [visual guidelines](../docs/design/VISUAL_GUIDELINES.md).                                                                                                                           |
| Fonts          | [Astro font configuration](astro.config.ts) loads IBM Plex Sans, IBM Plex Mono, Michroma and local status glyphs.                                                                                                                                                                       |
| Social image   | Replace the [source](../docs/design/assets/social-preview.png) and [public copy](public/social-preview.png) together.                                                                                                                                                                   |
| Backup formats | The [schema route](src/pages/schemas/backup/[version].json.ts) serves [published versions](../packages/backup) such as [v1](https://goodstate.dev/schemas/backup/v1.json). [Headers](public/_headers) allow cross-origin reads and immutable caching. Never change a published version. |
| Analytics      | Set `POSTHOG_KEY` at build time to enable [cookieless PostHog](src/components/posthog.astro).                                                                                                                                                                                           |

## Deployment

Workers Builds runs `pnpm build` in `website/`. The [`goodstate-website` Worker](wrangler.jsonc) serves `dist` on goodstate.dev and returns `404.html` for unknown paths.

For a manual production deployment, build first, then run `pnpm run deploy` from `website/`.
