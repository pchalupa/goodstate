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
		}),
	],
});
