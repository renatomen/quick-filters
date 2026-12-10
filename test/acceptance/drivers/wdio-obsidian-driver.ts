import { browser } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';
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

	async createNote(name: string): Promise<void> {
		await obsidianPage.write(notePath(name), '');
	}

	async createBase(name: string, view: string): Promise<void> {
		// A base with no filter of its own lists every file in the vault. The table layout
		// with no column choice shows one column, the file name.
		const definition = ['views:', '  - type: table', `    name: ${JSON.stringify(view)}`, ''].join('\n');
		await obsidianPage.write(basePath(name), definition);
	}

	async notesShownIn(base: string, view: string): Promise<string[]> {
		const path = basePath(base);
		const activePath = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path);
		if (activePath !== path) {
			await obsidianPage.openFile(path);
		}

		// Read what is on screen, in one step so a redraw cannot be caught half way.
		// Relies on undocumented Bases markup: the view element carries its name, and each
		// row of the table links to its file from the file name cell.
		const shownFiles = await browser.executeObsidian(({ app, obsidian }, viewName) => {
			const tab = app.workspace.getActiveViewOfType(obsidian.ItemView);
			const viewEl = Array.from(tab?.containerEl.querySelectorAll<HTMLElement>('.bases-view') ?? []).find(
				(el) => el.dataset.viewName === viewName,
			);
			if (!viewEl) {
				return null;
			}
			return Array.from(viewEl.querySelectorAll('.bases-tbody .bases-tr')).map(
				(row) => row.querySelector('[data-property="file.name"] .internal-link')?.getAttribute('data-href') ?? '',
			);
		}, view);

		if (shownFiles === null) {
			throw new Error(`The view "${view}" of the base "${base}" is not on screen.`);
		}
		// A base lists files of every kind, itself included; only notes are reported.
		return shownFiles.filter((file) => file.endsWith('.md')).map((file) => file.slice(file.lastIndexOf('/') + 1, -'.md'.length));
	}
}

function notePath(name: string): string {
	return `${name}.md`;
}

function basePath(name: string): string {
	return `${name}.base`;
}
