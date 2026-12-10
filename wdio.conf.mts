import * as path from 'node:path';
import { parseObsidianVersions } from 'wdio-obsidian-service';

// Obsidian and its matching driver are downloaded here once and reused.
const cacheDir = path.resolve('.obsidian-cache');

// The earliest supported release (minAppVersion in manifest.json) and the latest
// public release. Identical pairs collapse into one run.
const obsidianVersions = await parseObsidianVersions('earliest/latest latest/latest', { cacheDir });
if (process.env.CI) {
	// CI keys its cache of the downloads on this line (see .github/workflows/ci.yml).
	console.log('obsidian-cache-key:', JSON.stringify(obsidianVersions));
}

export const config: WebdriverIO.Config = {
	runner: 'local',
	framework: 'mocha',
	specs: ['./test/acceptance/specs/**/*.spec.ts'],

	capabilities: obsidianVersions.map<WebdriverIO.Capabilities>(([appVersion, installerVersion]) => ({
		browserName: 'obsidian',
		'wdio:obsidianOptions': {
			appVersion,
			installerVersion,
			plugins: ['.'],
			vault: 'test/acceptance/vault',
		},
	})),

	services: ['obsidian'],
	// The spec reporter, naming the Obsidian version each specification ran on.
	reporters: ['obsidian'],
	cacheDir,

	mochaOpts: {
		ui: 'bdd',
		timeout: 60 * 1000,
	},
	logLevel: 'warn',
};
