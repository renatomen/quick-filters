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

// Installed beside this plugin: a plugin of the tests' own that adds a view type to Bases, as a community
// plugin does, so that the quick filters can be tried on a view drawn by another plugin.
const otherViewTypePlugin = 'test/acceptance/vault/.obsidian/plugins/roll-view';

// Specifications in this folder run at phone size under emulated mobile, and nowhere else.
const phoneSpecs = './test/acceptance/specs/phone/**/*.spec.ts';
// The size of a phone. Obsidian shows its tablet interface from 600 pixels up.
const phoneSize = { width: 390, height: 844 };
// Specifications in this folder run at tablet size under emulated mobile, and nowhere else.
const tabletSpecs = './test/acceptance/specs/tablet/**/*.spec.ts';
// The size of a tablet held upright.
const tabletSize = { width: 768, height: 1024 };

export const config: WebdriverIO.Config = {
	runner: 'local',
	framework: 'mocha',
	specs: ['./test/acceptance/specs/**/*.spec.ts'],

	// Each release runs three times: as the desktop app with every specification but the phone and
	// tablet ones, with its mobile interface at phone size with the phone ones only, and at tablet
	// size with the tablet ones only.
	capabilities: obsidianVersions.flatMap<WebdriverIO.Capabilities>(([appVersion, installerVersion]) => {
		const obsidianOptions = { appVersion, installerVersion, plugins: ['.', otherViewTypePlugin], vault: 'test/acceptance/vault' };
		return [
			{
				browserName: 'obsidian',
				'wdio:obsidianOptions': obsidianOptions,
				'wdio:exclude': [phoneSpecs, tabletSpecs],
			},
			{
				browserName: 'obsidian',
				// The desktop app showing Obsidian's mobile interface. It is not the mobile app:
				// that one runs on another runtime, on a real device.
				'wdio:obsidianOptions': { ...obsidianOptions, emulateMobile: true },
				'goog:chromeOptions': { mobileEmulation: { deviceMetrics: phoneSize } },
				'wdio:specs': [phoneSpecs],
			},
			{
				browserName: 'obsidian',
				'wdio:obsidianOptions': { ...obsidianOptions, emulateMobile: true },
				'goog:chromeOptions': { mobileEmulation: { deviceMetrics: tabletSize } },
				'wdio:specs': [tabletSpecs],
			},
		];
	}),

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
