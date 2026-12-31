import starlight from "@astrojs/starlight";
import { defineConfig, envField, fontProviders } from "astro/config";
import starlightLinksValidator from "starlight-links-validator";
import starlightLlmsTxt from "starlight-llms-txt";

export default defineConfig({
	site: "https://goodstate.dev",
	env: {
		schema: {
			POSTHOG_KEY: envField.string({ context: "server", access: "public", optional: true }),
		},
	},
	fonts: [
		{
			provider: fontProviders.fontsource(),
			name: "IBM Plex Sans",
			cssVariable: "--gs-font-sans-face",
			weights: ["100 700"],
			styles: ["normal"],
			fallbacks: ["system-ui", "-apple-system", "Segoe UI", "sans-serif"],
		},
		{
			provider: fontProviders.fontsource(),
			name: "IBM Plex Mono",
			cssVariable: "--gs-font-mono-face",
			weights: [400, 500],
			styles: ["normal"],
			fallbacks: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
		},
		{
			provider: fontProviders.local(),
			name: "Goodstate Status Glyphs",
			cssVariable: "--gs-font-status-face",
			fallbacks: [],
			options: {
				variants: [
					{
						src: ["./src/assets/fonts/status-glyphs.woff2"],
						weight: "400 500",
						style: "normal",
						unicodeRange: ["U+00D7", "U+2190", "U+2192", "U+25A0", "U+25C6", "U+25CB", "U+25CF", "U+25D0"],
					},
				],
			},
		},
		{
			provider: fontProviders.fontsource(),
			name: "Michroma",
			cssVariable: "--gs-font-display-face",
			weights: [400],
			styles: ["normal"],
			fallbacks: ["sans-serif"],
		},
	],
	integrations: [
		starlight({
			title: "goodstate",
			description: "Local-first state management for TypeScript.",
			logo: {
				light: "./src/assets/logo-light.svg",
				dark: "./src/assets/logo-dark.svg",
				replacesTitle: true,
			},
			social: [{ icon: "github", label: "GitHub", href: "https://github.com/pchalupa/goodstate" }],
			editLink: { baseUrl: "https://github.com/pchalupa/goodstate/edit/main/website/" },
			customCss: ["./src/styles/theme.css"],
			components: { Head: "./src/components/head.astro" },
			head: [
				{ tag: "meta", attrs: { property: "og:image", content: "https://goodstate.dev/social-preview.png" } },
				{ tag: "meta", attrs: { property: "og:image:width", content: "1280" } },
				{ tag: "meta", attrs: { property: "og:image:height", content: "640" } },
				{ tag: "meta", attrs: { name: "twitter:image", content: "https://goodstate.dev/social-preview.png" } },
			],
			sidebar: [
				{
					label: "Start",
					items: ["start/introduction", "start/quick-start", "start/how-it-works"],
				},
			],
			plugins: [
				starlightLinksValidator({ exclude: ["#playground", "/#playground"] }),
				starlightLlmsTxt({
					details:
						"Coding agents: Goodstate ships agent skills with its packages. Install them with `npx skills add pchalupa/goodstate`, or link them from the installed packages, and read the `goodstate` skill before you write Goodstate code. These pages are written for people.",
				}),
			],
		}),
	],
});
