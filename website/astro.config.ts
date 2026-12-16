import starlight from "@astrojs/starlight";
import { defineConfig } from "astro/config";

export default defineConfig({
	site: "https://goodstate.dev",
	integrations: [
		starlight({
			title: "goodstate",
			social: [{ icon: "github", label: "GitHub", href: "https://github.com/pchalupa/goodstate" }],
			customCss: ["./src/styles/theme.css"],
		}),
	],
});
