import { browser } from '@wdio/globals';
import type { ObsidianDriver } from './obsidian-driver';

/** The plugin id from manifest.json, in the camelCase form wdio-obsidian-service lists plugins under. */
const PLUGIN_KEY = 'quickFilters';

/** Drives a real, sandboxed Obsidian through WebdriverIO and wdio-obsidian-service. */
export class WdioObsidianDriver implements ObsidianDriver {
	async pluginLoadProblems(): Promise<string[]> {
		const problems: string[] = [];

		// Obsidian keeps a plugin listed even when its load failed, so being listed only
		// proves it was installed and enabled. A failed load shows up in the console.
		const listed = await browser.executeObsidian(({ plugins }, key) => key in plugins, PLUGIN_KEY);
		if (!listed) {
			problems.push('The plugin is not installed and enabled.');
		}

		const entries = (await browser.getLogs('browser')) as { level: string; message: string }[];
		for (const entry of entries) {
			if (entry.level === 'SEVERE') {
				problems.push(entry.message);
			}
		}

		return problems;
	}
}
