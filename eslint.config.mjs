import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';
import { globalIgnores, defineConfig } from 'eslint/config';

export default defineConfig(
	globalIgnores([
		'node_modules',
		'esbuild.config.mjs',
		'versions.json',
		'main.js',
		'package.json',
		'package-lock.json',
		'tsconfig.json',
		'docs',
		'.compound-engineering',
	]),
	{
		languageOptions: {
			globals: {
				...globals.browser,
			},
			parserOptions: {
				projectService: {
					allowDefaultProject: [
						'eslint.config.mjs', 'manifest.json', 'wdio.conf.mts', 'vitest.config.ts',
						'test/acceptance/vault/.obsidian/plugins/roll-view/main.js',
						'scripts/sonar-verdict.mjs', 'test/sonar/verdict.test.mjs',
					],
				},
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.json'],
			},
		},
	},
	...obsidianmd.configs.recommended,
	// Bases internals stay in src/bases/ (KTD2). The types of `@obsidian-typings` augment the module
	// `obsidian` for every file, so the compiler no longer keeps them out of the rest of `src/`: this does.
	{
		files: ['src/**/*.ts'],
		ignores: ['src/bases/**'],
		rules: {
			'no-restricted-syntax': [
				'error',
				{
					selector: ':matches(ImportDeclaration, ExportNamedDeclaration, ExportAllDeclaration)[source.value=/^@obsidian-typings\\//]',
					message: 'Types of Obsidian internals are named in src/bases/ only (KTD2).',
				},
				{
					selector:
						'MemberExpression[property.name=/^(_|controller|query|results|currentFile|viewHeaderEl|viewContainerEl|requestNotifyView|unrecognizedData|getViewConfig|saveFn|setQuery|dirty|savePromise|internalPlugins)$/]',
					message: 'Bases internals are used in src/bases/ only (KTD2): reach them through a view handle.',
				},
			],
		},
	},
);
