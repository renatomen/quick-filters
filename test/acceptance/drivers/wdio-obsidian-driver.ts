import { browser } from '@wdio/globals';
import { obsidianPage } from 'wdio-obsidian-service';
import type { BaseDescription, ObsidianDriver, QuickFilterDefinition, StoredBase } from './obsidian-driver';

/** The plugin id from manifest.json. */
const PLUGIN_ID = 'quick-filters';
/** The same id in the camelCase form wdio-obsidian-service lists plugins under. */
const PLUGIN_KEY = 'quickFilters';

/** How long a control of Bases may take to appear before a step gives up. */
const CONTROL_TIMEOUT_MS = 3000;

/** The parts of a base file this driver reads or writes. The key names are the storage proposal of U2. */
interface BaseFile {
	/** Top-level section: the quick filters the base defines. */
	quickFilters?: QuickFilterDefinition[];
	views?: BaseFileView[];
}

interface BaseFileView {
	type: string;
	name: string;
	sort?: unknown[];
}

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

	async switchOffQuickFilters(): Promise<void> {
		await obsidianPage.disablePlugin(PLUGIN_ID);
		const stillOn = await browser.executeObsidian(({ plugins }, key) => key in plugins, PLUGIN_KEY);
		if (stillOn) {
			throw new Error('Quick filters could not be switched off.');
		}
	}

	async createNote(name: string): Promise<void> {
		await obsidianPage.write(notePath(name), '');
	}

	async createBase(name: string, base: BaseDescription): Promise<void> {
		// A base with no filter of its own lists every file in the vault. The table layout
		// with no column choice shows one column, the file name.
		const file: BaseFile = {
			...(base.quickFilters ? { quickFilters: base.quickFilters } : {}),
			views: [{ type: 'table', name: base.view }],
		};
		const text = await browser.executeObsidian(({ obsidian }, data) => obsidian.stringifyYaml(data), file);
		await obsidianPage.write(basePath(name), text);
	}

	async notesShownIn(base: string, view: string): Promise<string[]> {
		await this.showBase(base);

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

	async sortViewByNoteName(base: string, view: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.showView(base, view);

		// Bases' own controls: the Sort button of the toolbar, the property picker of the
		// first sort row, then the file name entry of the list it opens.
		await click(`${ACTIVE_TAB} .bases-toolbar-sort-menu .text-icon-button`, `The sort control of ${where} was not found.`);
		await click('.menu.bases-toolbar-sort-menu .bases-sort-property', `The sort control of ${where} offers no property to sort by.`);
		await click(
			'//div[contains(@class,"suggestion-container")]//div[contains(@class,"suggestion-item")][.//span[normalize-space()="file.name"]]',
			`The sort control of ${where} does not offer the note name.`,
		);
		await closeMenus();
	}

	async storedBase(base: string): Promise<StoredBase> {
		const file = await browser.executeObsidian(async ({ app, obsidian }, path) => {
			// Read from disk, not from what an open tab holds in memory.
			if (!(await app.vault.adapter.exists(path))) {
				return null;
			}
			return obsidian.parseYaml(await app.vault.adapter.read(path)) as BaseFile | null;
		}, basePath(base));

		if (file === null) {
			throw new Error(`The base "${base}" has no file, or its file is empty.`);
		}
		return {
			quickFilters: (file.quickFilters ?? []).map(({ caption, criteria }) => ({ caption, criteria })),
			views: (file.views ?? []).map((view) => ({ name: view.name, sorted: (view.sort ?? []).length > 0 })),
		};
	}

	/** Brings the tab of a base to the front, opening one when the base is not the active file. */
	private async showBase(base: string): Promise<void> {
		const path = basePath(base);
		const activePath = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path);
		if (activePath !== path) {
			await obsidianPage.openFile(path);
		}
	}

	/** Brings the tab of a base to the front and makes sure it shows the given view. */
	private async showView(base: string, view: string): Promise<void> {
		await this.showBase(base);
		const viewEl = browser.$(`${ACTIVE_TAB} .bases-view[data-view-name=${JSON.stringify(view)}]`);
		await viewEl.waitForExist({
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The view "${view}" of the base "${base}" is not on screen.`,
		});
	}
}

/** The tab that is in front in the main area. */
const ACTIVE_TAB = '.workspace-leaf.mod-active';

/** Clicks a control once it can be clicked, or fails with the given problem. */
async function click(selector: string, problem: string): Promise<void> {
	const control = browser.$(selector);
	await control.waitForClickable({ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: problem });
	await control.click();
}

/** Closes every menu and list that is open, the way a user dismisses them. */
async function closeMenus(): Promise<void> {
	const anyOpen = () => browser.execute(() => document.querySelector('body > .menu, body > .suggestion-container') !== null);
	await browser.waitUntil(
		async () => {
			if (!(await anyOpen())) {
				return true;
			}
			await browser.keys('Escape');
			return false;
		},
		{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: 'A menu of Bases stayed open.' },
	);
}

function notePath(name: string): string {
	return `${name}.md`;
}

function basePath(name: string): string {
	return `${name}.base`;
}
