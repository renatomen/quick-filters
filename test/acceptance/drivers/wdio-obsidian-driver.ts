import { browser } from '@wdio/globals';
import type { TFile } from 'obsidian';
import { obsidianPage } from 'wdio-obsidian-service';
import type {
	BaseDescription,
	Layout,
	NoteProperties,
	ObsidianDriver,
	OfferedQuickFilter,
	QuickFilterDefinition,
	StoredBase,
} from './obsidian-driver';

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
	formulas?: Record<string, string>;
	views?: BaseFileView[];
}

interface BaseFileView {
	type: string;
	name: string;
	filters?: { and: string[] };
	sort?: unknown[];
	/** Inside a view entry: the quick filters the view offers. */
	quickFilters?: OfferedQuickFilter[];
}

/**
 * The undocumented parts of Bases this driver reaches into, under the names Obsidian 1.15.1 gives them.
 * A base tab keeps its controller in `controller`.
 */
interface BasesController {
	/** The name of the view the controller shows. */
	viewName: string;
	/** The parsed base; replaced whenever the file changes. */
	query: object | null;
	/** The files the base's and the view's own filters let through, each with the entry expressions are evaluated against. */
	results: Map<TFile, BasesEntry>;
}

/** The class of a parsed base. Its parser also turns a filter in file syntax into a filter Bases can evaluate. */
interface BasesQueryClass {
	parse(file: { filters: string }): { filters: BasesFilter };
}

interface BasesFilter {
	test(entry: BasesEntry): boolean;
}

type BasesEntry = object;

/** The icon Bases shows for each layout; labels follow the system language, icons do not. */
const LAYOUT_ICON: Record<Layout, string> = {
	table: 'lucide-table',
	cards: 'lucide-layout-grid',
};

/** The menu the Views button of a base opens, and the settings page of one view inside it. */
const VIEWS_MENU = '.menu.bases-toolbar-views-menu';
const VIEW_SETTINGS = `${VIEWS_MENU} .view-config-menu`;
const VIEW_NAME_FIELD = `${VIEW_SETTINGS} input[type="text"]`;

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

	async createNote(name: string, properties: NoteProperties = {}): Promise<void> {
		const text = await browser.executeObsidian(
			({ obsidian }, data) => (Object.keys(data).length > 0 ? `---\n${obsidian.stringifyYaml(data)}---\n` : ''),
			properties,
		);
		await obsidianPage.write(notePath(name), text);
	}

	async writeBase(name: string, base: BaseDescription): Promise<void> {
		// The table layout with no column choice shows one column, the file name.
		const file: BaseFile = {
			...(base.quickFilters ? { quickFilters: base.quickFilters } : {}),
			...(base.formulas ? { formulas: base.formulas } : {}),
			views: base.views.map(({ name: viewName, filter, offers }) => ({
				type: 'table',
				name: viewName,
				...(filter ? { filters: { and: [filter] } } : {}),
				...(offers ? { quickFilters: offers } : {}),
			})),
		};
		await browser.executeObsidian(
			async ({ app, obsidian }, path, data) => {
				const text = obsidian.stringifyYaml(data);
				const existing = app.vault.getFileByPath(path);
				if (existing) {
					// The way the plugin will write a base: Obsidian's atomic file processing.
					await app.vault.process(existing, () => text);
				} else {
					await app.vault.create(path, text);
				}
			},
			basePath(name),
			file,
		);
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
		return noteNames(shownFiles);
	}

	async notesMeeting(base: string, view: string, criteria: string): Promise<string[]> {
		await this.showBase(base);

		const met = await browser.executeObsidian(
			({ app, obsidian }, viewName, expression) => {
				const tab = app.workspace.getActiveViewOfType(obsidian.ItemView) as { controller?: BasesController } | null;
				const controller = tab?.controller;
				if (!controller?.query || controller.viewName !== viewName) {
					return null;
				}
				// Bases' own evaluator: its parser turns the criteria into a filter, and the filter
				// judges the very entries the live view holds, with the base's formulas and current file.
				const filter = (controller.query.constructor as unknown as BasesQueryClass).parse({ filters: expression }).filters;
				const files: string[] = [];
				for (const [file, entry] of controller.results) {
					if (filter.test(entry)) {
						files.push(file.path);
					}
				}
				return files;
			},
			view,
			criteria,
		);

		if (met === null) {
			throw new Error(`The view "${view}" of the base "${base}" is not on screen.`);
		}
		return noteNames(met);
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

	async changeViewLayout(base: string, view: string, layout: Layout): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.openViewSettings(base, view);

		// The Layout picker is the first picker of the settings page.
		await click(`${VIEW_SETTINGS} .combobox-button`, `The settings of ${where} offer no layout to choose.`);
		await click(
			`.suggestion-container .suggestion-item:has(.${LAYOUT_ICON[layout]})`,
			`The settings of ${where} do not offer the ${layout} layout.`,
		);
		await closeMenus();
	}

	async moveViewToFirstPlace(base: string, view: string): Promise<void> {
		await this.openViewSettings(base, view);
		// "Default view" moves the view to the front of the list.
		await this.chooseViewAction(base, view, 'lucide-layers-2', 'make it the first view');
		await closeMenus();
	}

	async renameView(base: string, view: string, newName: string): Promise<void> {
		await this.openViewSettings(base, view);
		await this.nameViewInSettings(base, view, newName);
		await closeMenus();
	}

	async duplicateView(base: string, view: string, copyName: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.openViewSettings(base, view);
		await this.chooseViewAction(base, view, 'lucide-files', 'duplicate it');

		// Bases opens the settings of the copy with a name of its own in the name field.
		// The copy joins the base once that field is confirmed.
		const nameField = browser.$(VIEW_NAME_FIELD);
		await browser.waitUntil(async () => (await nameField.isExisting()) && (await nameField.getValue()) !== view, {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `Bases did not open the settings of a copy of ${where}.`,
		});
		await this.nameViewInSettings(base, view, copyName);
		await closeMenus();
	}

	async deleteView(base: string, view: string): Promise<void> {
		await this.openViewSettings(base, view);
		await this.chooseViewAction(base, view, 'lucide-trash-2', 'delete it');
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
			views: (file.views ?? []).map((view) => ({
				name: view.name,
				layout: view.type,
				sorted: (view.sort ?? []).length > 0,
				offers: (view.quickFilters ?? []).map(({ caption, pinned }) => ({ caption, pinned })),
			})),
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

	/** Opens Bases' settings page of a view, through the Views button of the base. */
	private async openViewSettings(base: string, view: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		if (view.includes('"')) {
			throw new Error(`The driver cannot look up a view whose name holds a double quote: ${view}`);
		}
		await this.showBase(base);
		await click(`${ACTIVE_TAB} .bases-toolbar-views-menu .text-icon-button`, `The list of views of the base "${base}" was not found.`);
		await click(
			'//div[contains(@class,"bases-toolbar-views-menu")]//div[contains(@class,"suggestion-item")]' +
				`[.//div[contains(@class,"bases-toolbar-menu-item-name")][normalize-space()="${view}"]]` +
				'//div[contains(@class,"bases-toolbar-menu-item-icon")]',
			`The list of views of the base "${base}" does not offer settings for ${where}.`,
		);
		await browser.$(VIEW_SETTINGS).waitForExist({
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The settings of ${where} did not open.`,
		});
	}

	/** Picks an entry, known by its icon, from the actions of the open settings page of a view. */
	private async chooseViewAction(base: string, view: string, icon: string, purpose: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await click(
			`${VIEWS_MENU} .bases-toolbar-menu-container-header .clickable-icon:not(.close-icon)`,
			`The settings of ${where} have no further actions.`,
		);
		await click(`.menu:not(.bases-toolbar-menu) .menu-item:has(.${icon})`, `The settings of ${where} do not offer to ${purpose}.`);
	}

	/** Types a name into the name field of the open settings page of a view and confirms it. */
	private async nameViewInSettings(base: string, view: string, name: string): Promise<void> {
		const nameField = browser.$(VIEW_NAME_FIELD);
		await nameField.waitForClickable({
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The settings of the view "${view}" of the base "${base}" have no name field.`,
		});
		await nameField.setValue(name);
		await browser.keys('Enter');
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

/** A base lists files of every kind, itself included; only notes are reported, by name. */
function noteNames(files: string[]): string[] {
	return files.filter((file) => file.endsWith('.md')).map((file) => file.slice(file.lastIndexOf('/') + 1, -'.md'.length));
}

function notePath(name: string): string {
	return `${name}.md`;
}

function basePath(name: string): string {
	return `${name}.base`;
}
