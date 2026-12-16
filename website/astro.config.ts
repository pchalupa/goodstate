import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://goodstate.dev",
	integrations: [
		starlight({
			title: "goodstate",
			logo: {
				light: "./src/assets/logo-light.svg",
				dark: "./src/assets/logo-dark.svg",
				replacesTitle: true,
			},
			social: [{ icon: "github", label: "GitHub", href: "https://github.com/pchalupa/goodstate" }],
			customCss: ["./src/styles/theme.css"],
			head: [
				{ tag: "meta", attrs: { property: "og:image", content: "https://goodstate.dev/social-preview.png" } },
				{ tag: "meta", attrs: { property: "og:image:width", content: "1280" } },
				{ tag: "meta", attrs: { property: "og:image:height", content: "640" } },
				{ tag: "meta", attrs: { name: "twitter:image", content: "https://goodstate.dev/social-preview.png" } },
			],
		}),
	],
});
