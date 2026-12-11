/** Strips the workspace packages' `declare` class fields, which `babel-preset-expo` rejects in every file. */
module.exports = function config(api) {
	api.cache(true);

	return {
		presets: ["babel-preset-expo"],
		overrides: [
			{
				test: (fileName) => Boolean(fileName?.endsWith(".ts")),
				plugins: [["@babel/plugin-transform-typescript", { allowDeclareFields: true, allowNamespaces: true }]],
			},
		],
	};
};
