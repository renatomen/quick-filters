import { readFile } from 'node:fs/promises';
import * as path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { browser } from '@wdio/globals';
import type { MarkdownView, TFile } from 'obsidian';
import { obsidianPage } from 'wdio-obsidian-service';
import type {
	BaseDescription,
	CriteriaJudgement,
	Filter,
	Layout,
	LiveView,
	NoteMode,
	NotePart,
	NoteProperties,
	ObsidianDriver,
	OfferedQuickFilter,
	PillGesture,
	Place,
	QuickFilterAction,
	QuickFilterDefinition,
	StoredBase,
	ToggleDrawing,
	ToggleLook,
	ViewLayout,
	ViewSignals,
} from './obsidian-driver';

/** The plugin id from manifest.json. */
const PLUGIN_ID = 'quick-filters';
/** The same id in the camelCase form wdio-obsidian-service lists plugins under. */
const PLUGIN_KEY = 'quickFilters';

/** The entry under which the plugin keeps, on a device, which quick filters are switched on in the vault. */
const SWITCHES_KEY = 'quick-filters-switches';

/** The Control, End, Shift, Tab, Enter and Arrow Down keys, as the WebDriver protocol names them. */
const CONTROL_KEY = '\uE009';
const END_KEY = '\uE010';
const SHIFT_KEY = '\uE008';
const F10_KEY = '\uE03A';
const TAB_KEY = '\uE004';
const ENTER_KEY = '\uE007';
const DOWN_KEY = '\uE015';

/** The most presses of a key spent on going to something with the keyboard: more stops than a toolbar of Bases has. */
const MOST_KEY_PRESSES = 12;

/** How many notes one step sent to the page creates, when many are created. */
const NOTES_PER_STEP = 500;

/** How long a control of Bases may take to appear before a step gives up. */
const CONTROL_TIMEOUT_MS = 3000;

/** The parts of a base file this driver reads or writes. The key names are the storage proposal of U2. */
interface BaseFile {
	/** Top-level section: the quick filters the base defines. */
	quickFilters?: QuickFilterDefinition[];
	formulas?: Record<string, string>;
	/** The base's own filter, which every view of it is held to. */
	filters?: Filter;
	views?: BaseFileView[];
}

interface BaseFileView {
	type: string;
	name: string;
	filters?: Filter;
	sort?: unknown[];
	/** The properties the view shows as columns, in order. */
	order?: string[];
	groupBy?: { property: string; direction: 'ASC' | 'DESC' };
	limit?: number;
	/** The summary the view shows below each column, by property: the name of one of Bases' summaries. */
	summaries?: Record<string, string>;
	/** Inside a view entry: the quick filters the view offers. */
	quickFilters?: OfferedQuickFilter[];
}

/**
 * The undocumented parts of Bases this driver reaches into, under the names Obsidian 1.15.1 gives them.
 * There is one controller per place a base is shown at. A base tab keeps its controller in `controller`.
 */
interface BasesController {
	/** The name of the view the controller shows. */
	viewName: string;
	/** The parsed base, replaced whenever the file changes. Its `file` is the base file; a base written in a note has none. */
	query: { file?: TFile } | null;
	/** The files the base's and the view's own filters let through, each with the entry expressions are evaluated against. */
	results: Map<TFile, BasesEntry>;
	/** What `this` stands for. For a base in a note it is that note; for a base tab it is the file in front. */
	currentFile: TFile | null;
	/** The element the view is drawn in, below the toolbar. */
	viewContainerEl: HTMLElement;
	/** The step that applies the search box, before sorting: it is given the entries to search and returns the ones to show. */
	applySearchQuery: (entries: BasesEntry[], order: unknown) => BasesEntry[];
	/** The toolbar of the place, with the button that lists the views. */
	viewHeaderEl: HTMLElement;
	/** Tells with "view-changed" that the place shows another view. */
	events: { on(name: 'view-changed', callback: () => void): unknown };
	/** Works out the notes to show and has the view draw them: it takes the entries out of `results` with the `values` of that map. */
	notifyView: () => void;
	/** Has `notifyView` run a little later, once for all the calls made until then. Whatever asks for the notes to be worked out again calls this. */
	requestNotifyView: () => void;
	/**
	 * The view on screen, replaced by a new object when the layout changes. Each time Bases has
	 * worked out the notes to show, it sets `data` and calls `onDataUpdated`, which draws them.
	 */
	view: { data: { data: { file: TFile }[] }; onDataUpdated: (...rest: unknown[]) => unknown } | null;
}

/** What the page keeps for this driver between two steps. */
interface PageMemory {
	/** How long each task took that held Obsidian up since freezes were watched, in milliseconds. */
	freezes?: number[];
	freezeWatch?: PerformanceObserver;
	/** The controllers the latest search for live views found, in the order it reported them. */
	basesFound?: BasesController[];
	/** The control of the list of quick filters a place showed before its view was changed, while the change is waited for. */
	listControlBefore?: Element | null;
	/** The controls of the list of quick filters that places showed when they were remembered, by what each is remembered by. */
	listControlsRemembered?: Element[];
	/** For each controller held back from working out its notes: how it is asked to, and whether it was asked since. */
	basesHeldBack?: WeakMap<BasesController, { ask: () => void; asked: boolean }>;
	/** What each watched controller has signalled; the files a view held are kept by path. */
	basesSignals?: WeakMap<BasesController, { drawn: { view: string; files: string[] }[]; changedTo: string[] }>;
	/** The views of the tabs of a base the latest close closed, until each has let go of its file. */
	basesClosing?: { file?: unknown }[];
	/** Marks every toolbar of a base Obsidian draws in a way quick filters do not know, while toolbars are so marked. */
	toolbarsRemarked?: MutationObserver;
}

/**
 * A live view as the search in the page reports it, with the position of its controller in the page's memory
 * and how far down the window its view starts.
 */
type FoundView = LiveView & { found: number; top: number };

/** What Obsidian 1.15.1 keeps of the CSS snippets of a vault, as far as the driver uses it. */
interface Snippets {
	enabledSnippets: Set<string>;
	readSnippets(): Promise<void>;
	setCssEnabledStatus(name: string, enabled: boolean): void;
}

/**
 * The name of the CSS snippet the driver hides the toolbars of bases with, and what it holds: it hides
 * the row of their own quick filters move to from a toolbar too narrow for them as well.
 */
/** What Obsidian 1.15.1 marks the toolbar of a base with, and a mark quick filters do not know, for a release that marks it otherwise. */
const TOOLBAR_CLASS = 'bases-toolbar';
const TOOLBAR_CLASS_UNKNOWN = 'bases-toolbar-of-another-release';

const TOOLBAR_HIDING_SNIPPET = 'hide-toolbars-of-bases';
const TOOLBAR_HIDING_CSS = '.bases-toolbar, .quick-filters-row { display: none; }\n';

/** The undocumented parts of a note's tab used to tell where in the note a base sits. */
interface NoteViewInternals {
	previewMode: { containerEl: HTMLElement; renderer: { sections: { el: HTMLElement; start: { line: number } }[] } };
	editor: { cm: { posAtDOM(node: Node): number; state: { doc: { lineAt(position: number): { number: number } } } } };
}

/** The class of a parsed base. Its parser also turns a filter in file syntax into a filter Bases can evaluate. */
interface BasesQueryClass {
	parse(file: { filters: string }): { filters: BasesFilter };
}

interface BasesFilter {
	/** Whether a note meets the filter. Throws when the filter cannot be worked out for the note. */
	test(entry: BasesEntry): boolean;
	/** Whether the filter, or a filter inside it, could not be read. Such a filter is met by no note. */
	hasError(): boolean;
	/** For a filter that is one expression: what the parser made of it. */
	rule?: { formula?: { parseError?: unknown } };
}

type BasesEntry = object;

/** The icon Bases shows for each layout; labels follow the system language, icons do not. */
const LAYOUT_ICON: Record<Layout, string> = {
	table: 'lucide-table',
	cards: 'lucide-layout-grid',
};

/**
 * The view type a base file names for each layout. The one of another plugin is the type of the plugin
 * the acceptance tests install beside this one (`test/acceptance/fixtures/roll-view`).
 */
const VIEW_TYPE: Record<ViewLayout, string> = {
	table: 'table',
	cards: 'cards',
	list: 'list',
	board: 'kanban',
	'of another plugin': 'roll',
};

/**
 * Where a view of each type draws the files it shows, by the type its element carries in
 * `data-view-type`: each `entry` is one file, whose name is in `name` inside it (the entry itself when
 * there is none), as the path a link goes to or as the name shown. Bases shows a note's name without
 * its `.md`. Relies on undocumented Bases markup, and on the markup of the plugin behind `VIEW_TYPE`.
 */
const FILES_DRAWN: Record<string, { entry: string; name: string | null; as: 'link' | 'shown name' }> = {
	table: { entry: '.bases-tbody .bases-tr', name: '[data-property="file.name"] .internal-link', as: 'link' },
	// A card of Bases' own, out of sight, measures the cards; it names no property.
	cards: { entry: '.bases-cards-item', name: '[data-property="file.name"] .bases-cards-line', as: 'shown name' },
	list: { entry: '.bases-list-item', name: '.internal-link', as: 'link' },
	roll: { entry: '.roll-view-entry', name: null, as: 'shown name' },
};

/** The menu the Views button of a base opens, and the settings page of one view inside it. */
const VIEWS_MENU = '.menu.bases-toolbar-views-menu';
const VIEW_SETTINGS = `${VIEWS_MENU} .view-config-menu`;
const VIEW_NAME_FIELD = `${VIEW_SETTINGS} input[type="text"]`;

/** Drives a real, sandboxed Obsidian through WebdriverIO and wdio-obsidian-service. */
export class WdioObsidianDriver implements ObsidianDriver {
	async runsAsOnAPhone(): Promise<boolean> {
		// What Obsidian itself goes by when it picks the interface to show.
		return (await obsidianPage.getPlatform()).isPhone;
	}

	async runsAsOnATablet(): Promise<boolean> {
		// What Obsidian itself goes by when it picks the interface to show.
		return (await obsidianPage.getPlatform()).isTablet;
	}

	async restartObsidian(): Promise<void> {
		// With no vault named, the harness quits the app and starts it again on the vault it has open,
		// with no new copy of the vault and with the folder the app keeps its own data in.
		await browser.reloadObsidian();
	}

	async forgetSwitches(): Promise<void> {
		// Obsidian keeps things for a vault on a device entry by entry; a device new to the vault has no such entry.
		await browser.executeObsidian(({ app }, key) => app.saveLocalStorage(key, null), SWITCHES_KEY);
	}

	async bytesOfSyncedData(): Promise<Uint8Array | null> {
		// Obsidian keeps the data of a plugin in one file in the plugin's folder, inside the settings
		// folder of the vault, and syncs it with the vault. Read straight from the disk of the sandbox vault.
		const file = path.join(obsidianPage.getVaultPath(), await obsidianPage.getConfigDir(), 'plugins', PLUGIN_ID, 'data.json');
		try {
			return await readFile(file);
		} catch (cause) {
			if ((cause as NodeJS.ErrnoException).code === 'ENOENT') {
				return null;
			}
			throw new Error('The data the quick filters plugin syncs cannot be read from disk.', { cause });
		}
	}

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

	async noticesShown(): Promise<string[]> {
		// In one step, so that a notice cannot go between two looks.
		return browser.execute((selector) => Array.from(document.querySelectorAll<HTMLElement>(selector)).map((notice) => notice.innerText.trim()), NOTICE);
	}

	async dismissNotices(): Promise<void> {
		// Obsidian takes a notice away a moment after it is clicked. Each is clicked once, where it is on screen.
		const notices = await browser.$$(NOTICE).getElements();
		await inSequence(notices, async notice => {
			// One that went by itself in the meantime is no longer there to click.
			await notice.click().catch(() => undefined);
		});
		await browser.waitUntil(async () => (await this.noticesShown()).length === 0, {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'A notice stayed on screen after it was clicked.',
		});
	}

	async switchOffQuickFilters(): Promise<void> {
		await obsidianPage.disablePlugin(PLUGIN_ID);
		const stillOn = await browser.executeObsidian(({ plugins }, key) => key in plugins, PLUGIN_KEY);
		if (stillOn) {
			throw new Error('Quick filters could not be switched off.');
		}
	}

	async switchOnQuickFilters(): Promise<void> {
		// What the switch of a plugin in the settings of Obsidian does. Obsidian leaves a plugin that is on as it is.
		await obsidianPage.enablePlugin(PLUGIN_ID);
		const on = await browser.executeObsidian(({ plugins }, key) => key in plugins, PLUGIN_KEY);
		if (!on) {
			throw new Error('Quick filters could not be switched on.');
		}
	}

	async emptyVault(): Promise<void> {
		// Back to the files the run started with, which are none: the vault of the suite holds only Obsidian's settings.
		// The files are deleted through Obsidian, which stays open and keeps its settings and plugins.
		await obsidianPage.resetVault();
	}

	async hideToolbarsOfBases(): Promise<void> {
		await browser.executeObsidian(
			async ({ app }, name, css) => {
				const { customCss } = app as unknown as { customCss: Snippets };
				const folder = `${app.vault.configDir}/snippets`;
				if (!(await app.vault.adapter.exists(folder))) {
					await app.vault.adapter.mkdir(folder);
				}
				await app.vault.adapter.write(`${folder}/${name}.css`, css);
				// Obsidian applies the snippets it has listed: the folder is listed again, as the settings of appearance do.
				await customCss.readSnippets();
				customCss.setCssEnabledStatus(name, true);
			},
			TOOLBAR_HIDING_SNIPPET,
			TOOLBAR_HIDING_CSS,
		);
		await this.untilSnippetApplied(true);
	}

	async showToolbarsOfBasesAgain(): Promise<void> {
		await browser.executeObsidian(({ app }, name) => {
			const { customCss } = app as unknown as { customCss: Snippets };
			if (customCss.enabledSnippets.has(name)) {
				customCss.setCssEnabledStatus(name, false);
			}
		}, TOOLBAR_HIDING_SNIPPET);
		await this.untilSnippetApplied(false);
	}

	async markToolbarsOfBasesOtherwise(): Promise<void> {
		await browser.execute(
			(usual, other) => {
				const memory = window as unknown as PageMemory;
				const remark = () => {
					for (const toolbar of Array.from(document.querySelectorAll(`.${usual}`))) {
						toolbar.classList.replace(usual, other);
					}
				};
				memory.toolbarsRemarked?.disconnect();
				remark();
				// Told of a toolbar as soon as Obsidian adds it, or marks it again, before anything else looks at the page.
				memory.toolbarsRemarked = new MutationObserver(remark);
				memory.toolbarsRemarked.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
			},
			TOOLBAR_CLASS,
			TOOLBAR_CLASS_UNKNOWN,
		);
	}

	async markToolbarsOfBasesAsBefore(): Promise<void> {
		await browser.execute(
			(usual, other) => {
				const memory = window as unknown as PageMemory;
				memory.toolbarsRemarked?.disconnect();
				delete memory.toolbarsRemarked;
				for (const toolbar of Array.from(document.querySelectorAll(`.${other}`))) {
					toolbar.classList.replace(other, usual);
				}
			},
			TOOLBAR_CLASS,
			TOOLBAR_CLASS_UNKNOWN,
		);
	}

	/** Waits until Obsidian draws with the snippet that hides toolbars, or without it: Obsidian applies a change of its snippets a moment later. */
	private async untilSnippetApplied(applied: boolean): Promise<void> {
		await browser.waitUntil(
			() =>
				browser.execute(
					(css, wanted) => Array.from(document.querySelectorAll('style')).some((style) => style.textContent === css) === wanted,
					TOOLBAR_HIDING_CSS,
					applied,
				),
			{
				timeout: CONTROL_TIMEOUT_MS,
				timeoutMsg: applied ? 'Obsidian does not draw with the snippet that hides the toolbars of bases.' : 'Obsidian still draws with the snippet that hides the toolbars of bases.',
			},
		);
	}

	async createNote(name: string, properties: NoteProperties = {}, parts: NotePart[] = []): Promise<void> {
		const prepared = parts.map((part) => {
			if ('base' in part) {
				return { base: baseFileOf(part.base) };
			}
			return 'embed' in part ? { embed: basePath(part.embed) + (part.view === undefined ? '' : `#${part.view}`) } : part;
		});
		const text = await browser.executeObsidian(
			({ obsidian }, data, body) => {
				const frontmatter = Object.keys(data).length > 0 ? `---\n${obsidian.stringifyYaml(data)}---\n` : '';
				const blocks = body.map((part) => {
					if ('text' in part) {
						return part.text;
					}
					return 'embed' in part ? `![[${part.embed}]]` : `\`\`\`base\n${obsidian.stringifyYaml(part.base)}\`\`\``;
				});
				return frontmatter + blocks.map((block) => `${block}\n`).join('\n');
			},
			properties,
			prepared,
		);
		await obsidianPage.write(notePath(name), text);
	}

	async createNotes(count: number, name: string): Promise<void> {
		const digits = String(count).length;
		// Some hundred notes for each step sent to the page, so that no step runs longer than the page is given.
		async function writeStep(from: number): Promise<void> {
			await browser.executeObsidian(
				async ({ app }, first, last, baseName, width) => {
					async function writeBatch(start: number): Promise<void> {
						const batch: Promise<unknown>[] = [];
						for (let number = start; number < start + 100 && number <= last; number++) {
							batch.push(app.vault.create(`${baseName} ${String(number).padStart(width, '0')}.md`, `Note ${number} of many.\n`));
						}
						await Promise.all(batch);
						if (start + 100 <= last) await writeBatch(start + 100);
					}
					await writeBatch(first);
				},
				from,
				Math.min(from + NOTES_PER_STEP - 1, count),
				name,
				digits,
			);
			if (from + NOTES_PER_STEP <= count) await writeStep(from + NOTES_PER_STEP);
		}
		if (count >= 1) await writeStep(1);
		// Obsidian reads what a new note holds a little later, and tells every open base each time it has read one.
		await browser.waitUntil(
			() =>
				browser.executeObsidian(({ app }, baseName) => {
					const created = app.vault.getMarkdownFiles().filter((file) => file.basename.startsWith(`${baseName} `));
					return created.every((file) => app.metadataCache.getFileCache(file) !== null);
				}, name),
			{ timeout: 60 * 1000, interval: 250, timeoutMsg: `Obsidian has not read the ${count} notes "${name}" in a minute.` },
		);
	}

	async openNote(note: string, mode: NoteMode): Promise<void> {
		const opened = await browser.executeObsidian(
			async ({ app }, path, viewMode) => {
				if (!app.vault.getFileByPath(path)) {
					return false;
				}
				const leaf = app.workspace.getLeaf('tab');
				// "source" with source: false is live preview, where bases in the note are shown live.
				await leaf.setViewState({ type: 'markdown', state: { file: path, mode: viewMode, source: false }, active: true });
				app.workspace.setActiveLeaf(leaf, { focus: true });
				return true;
			},
			notePath(note),
			mode === 'reading' ? 'preview' : 'source',
		);
		if (!opened) {
			throw new Error(`There is no note "${note}" to open.`);
		}
	}

	async closeNote(note: string): Promise<void> {
		const closed = await browser.executeObsidian(({ app }, path) => {
			const tabs = app.workspace.getLeavesOfType('markdown').filter((leaf) => leaf.getViewState().state?.file === path);
			for (const tab of tabs) {
				// What the close button of a tab does.
				tab.detach();
			}
			return tabs.length;
		}, notePath(note));
		if (closed === 0) {
			throw new Error(`The note "${note}" is not open in any tab to be closed.`);
		}
	}

	async openNoteBeside(note: string): Promise<void> {
		const opened = await browser.executeObsidian(async ({ app }, path) => {
			if (!app.vault.getFileByPath(path)) {
				return false;
			}
			// A split: the tab in front stays where it is, and the note gets a pane of its own next to it.
			const leaf = app.workspace.getLeaf('split');
			await leaf.setViewState({ type: 'markdown', state: { file: path, mode: 'source', source: false }, active: true });
			app.workspace.setActiveLeaf(leaf, { focus: true });
			return true;
		}, notePath(note));
		if (!opened) {
			throw new Error(`There is no note "${note}" to open.`);
		}
	}

	async scrollNoteToEnd(note: string): Promise<void> {
		const where = `The note "${note}"`;
		// The part of the note that scrolls: the page of a note shown for reading, the editor of one shown for editing.
		const scrollToEnd = () =>
			browser.executeObsidian(({ app, obsidian }, path) => {
				const view = app.workspace.getActiveViewOfType(obsidian.MarkdownView);
				if (view?.file?.path !== path) {
					return 'not in front';
				}
				const scroller = view.containerEl.querySelector<HTMLElement>(view.getMode() === 'preview' ? '.markdown-preview-view' : '.cm-scroller');
				if (!scroller) {
					return 'not scrollable';
				}
				scroller.scrollTop = scroller.scrollHeight;
				return scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1 ? 'at its end' : 'further to go';
			}, notePath(note));
		// What comes on screen is drawn then, which can make the note longer: scrolled again until its end stays its end.
		await browser.waitUntil(
			async () => {
				const now = await scrollToEnd();
				if (now === 'not in front' || now === 'not scrollable') {
					throw new Error(`${where} is ${now === 'not in front' ? 'not in front to be scrolled' : 'not shown in a way that scrolls'}.`);
				}
				return now === 'at its end';
			},
			{ timeout: CONTROL_TIMEOUT_MS, interval: 100, timeoutMsg: `${where} could not be scrolled to its end.` },
		);
	}

	async typeIntoNote(note: string, text: string): Promise<void> {
		const inFront = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path);
		if (inFront !== notePath(note)) {
			throw new Error(`The note "${note}" is not in front to be typed into.`);
		}
		await click(`${ACTIVE_TAB} .cm-content`, `The note "${note}" is not open for editing.`);
		// To the end of the note, then one key after the other.
		await browser.keys([CONTROL_KEY, END_KEY]);
		await typeKeys(text);
	}

	async watchFreezes(): Promise<void> {
		await browser.execute(() => {
			const memory = window as unknown as PageMemory;
			memory.freezeWatch?.disconnect();
			const freezes: number[] = (memory.freezes = []);
			// The browser reports each task that kept the page from reacting for more than 50 milliseconds.
			memory.freezeWatch = new PerformanceObserver((list) => {
				for (const task of list.getEntries()) {
					freezes.push(task.duration);
				}
			});
			memory.freezeWatch.observe({ entryTypes: ['longtask'] });
		});
	}

	async longestFreeze(): Promise<number> {
		const freezes = await browser.execute(() => {
			const memory = window as unknown as PageMemory;
			// Reports the browser has made and not handed over yet.
			for (const task of memory.freezeWatch?.takeRecords() ?? []) {
				memory.freezes?.push(task.duration);
			}
			return memory.freezes ?? null;
		});
		if (freezes === null) {
			throw new Error('Obsidian is not being watched for freezes.');
		}
		return Math.max(0, ...freezes);
	}

	async restoreTabs(): Promise<void> {
		// Loading a layout is what Obsidian does with its saved tabs at startup. Here the layout
		// loaded is the current one, so the same tabs come back, with the background ones not loaded.
		await browser.executeObsidian(async ({ app }) => {
			await app.workspace.changeLayout(app.workspace.getLayout());
		});
	}

	async showTabOf(base: string): Promise<void> {
		if (base.includes('"')) {
			throw new Error(`The driver cannot look up a base whose name holds a double quote: ${base}`);
		}
		await click(
			`.mod-root .workspace-tab-header[data-type="bases"][aria-label="${base}"]`,
			`The base "${base}" has no tab to bring to the front.`,
		);
	}

	async liveViews(): Promise<LiveView[]> {
		return (await this.findLiveViews()).map(({ place, view, noteMode, onScreen }) => ({
			place,
			view,
			onScreen,
			...(noteMode ? { noteMode } : {}),
		}));
	}

	async watchSignals(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		await browser.execute((position) => {
			const memory = window as unknown as PageMemory;
			const controller = memory.basesFound?.[position];
			if (!controller) {
				return;
			}
			const signals: { drawn: { view: string; files: string[] }[]; changedTo: string[] } = { drawn: [], changedTo: [] };
			memory.basesSignals ??= new WeakMap();
			memory.basesSignals.set(controller, signals);

			// Drawing completed: the step of the view that Bases calls with new data has returned.
			// It is wrapped on the view object itself, so no other place is touched.
			const watched = new WeakSet<object>();
			const watchDrawing = () => {
				const view = controller.view;
				if (!view || watched.has(view)) {
					return;
				}
				watched.add(view);
				const draw = view.onDataUpdated;
				view.onDataUpdated = function (this: typeof view, ...rest: unknown[]) {
					const result = draw.apply(this, rest);
					signals.drawn.push({ view: controller.viewName, files: this.data.data.map((entry) => entry.file.path) });
					return result;
				};
			};
			// View changed: an event of the controller. A change of layout brings a new view object to watch.
			controller.events.on('view-changed', () => {
				signals.changedTo.push(controller.viewName);
				watchDrawing();
			});
			watchDrawing();
		}, found);
	}

	async signalsOf(place: Place): Promise<ViewSignals> {
		const found = await this.onScreenAt(place);
		const signals = await browser.execute((position) => {
			const memory = window as unknown as PageMemory;
			const controller = memory.basesFound?.[position];
			return (controller && memory.basesSignals?.get(controller)) ?? null;
		}, found);
		if (signals === null) {
			throw new Error(`${describePlace(place)} is not being watched for signals.`);
		}
		return {
			drawn: signals.drawn.map(({ view, files }) => ({ view, notes: noteNames(files).sort(compareNames) })),
			changedTo: signals.changedTo,
		};
	}

	async rememberQuickFiltersDrawnAt(place: Place): Promise<number> {
		const found = await this.onScreenAt(place);
		// The control of the list is drawn anew each time quick filters are drawn at the place, whatever the view offers.
		const remembered = await browser.execute(
			(position, selector) => {
				const memory = window as unknown as PageMemory;
				const control = memory.basesFound?.[position]?.viewHeaderEl.parentElement?.querySelector(selector) ?? null;
				if (control === null) {
					return null;
				}
				memory.listControlsRemembered ??= [];
				return memory.listControlsRemembered.push(control) - 1;
			},
			found,
			LIST_CONTROL_OF_PLACE,
		);
		if (remembered === null) {
			throw new Error(`${describePlace(place)} shows no quick filters to remember.`);
		}
		return remembered;
	}

	async quickFiltersDrawnAgainAt(place: Place, remembered: number): Promise<boolean> {
		const found = await this.onScreenAt(place);
		return browser.execute(
			(position, selector, which) => {
				const memory = window as unknown as PageMemory;
				const now = memory.basesFound?.[position]?.viewHeaderEl.parentElement?.querySelector(selector) ?? null;
				return now !== null && now !== memory.listControlsRemembered?.[which];
			},
			found,
			LIST_CONTROL_OF_PLACE,
			remembered,
		);
	}

	async switchView(place: Place, view: string): Promise<void> {
		const where = describePlace(place);
		const found = await this.onScreenAt(place);
		// Bases' own controls: the Views button in the toolbar of the place, then the row of the view.
		const viewsButton = await browser.execute((position) => {
			const toolbar = (window as unknown as PageMemory).basesFound?.[position]?.viewHeaderEl;
			return toolbar?.querySelector<HTMLElement>('.bases-toolbar-views-menu .text-icon-button') ?? null;
		}, found);
		if (viewsButton === null) {
			throw new Error(`${where} has no list of views.`);
		}
		const control = browser.$(viewsButton);
		await control.waitForClickable({ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `The list of views of ${where} cannot be opened.` });
		// Quick filters draw their controls for the view changed to once Bases tells of the change, and close a list
		// that is open then: one opened before that is the list of the view before. So the change is waited for.
		const drawnBefore = await browser.execute(
			(position, selector) => {
				const memory = window as unknown as PageMemory;
				memory.listControlBefore = memory.basesFound?.[position]?.viewHeaderEl.parentElement?.querySelector(selector) ?? null;
				return memory.listControlBefore !== null;
			},
			found,
			LIST_CONTROL_OF_PLACE,
		);
		await control.click();
		await click(rowOfView(view), `${where} has no view "${view}" to change to.`);
		await closeMenus();
		if (drawnBefore) {
			await browser.waitUntil(
				() =>
					browser.execute(
						(position, selector) => {
							const memory = window as unknown as PageMemory;
							const now = memory.basesFound?.[position]?.viewHeaderEl.parentElement?.querySelector(selector) ?? null;
							return now !== null && now !== memory.listControlBefore;
						},
						found,
						LIST_CONTROL_OF_PLACE,
					),
				{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `${where} did not draw its quick filters for the view "${view}" it changed to.` },
			);
		}
	}

	async switchViewByKeyboard(place: Place, view: string): Promise<void> {
		const where = describePlace(place);
		await this.onScreenAt(place);
		// The command is typed by the name it goes by in the language Obsidian runs in.
		const command = await browser.executeObsidian(({ app }) => {
			const commands = (app as unknown as { commands: { findCommand(id: string): { name: string } | undefined } }).commands;
			return commands.findCommand('bases:change-view')?.name ?? null;
		});
		if (command === null) {
			throw new Error('Obsidian has no command that changes the view of a base.');
		}
		// Obsidian's hotkey for its command palette; the command then asks for the view in a list of its own.
		await browser.keys([CONTROL_KEY, 'p']);
		await chooseByKeyboard(command, `The command palette does not offer "${command}".`);
		await chooseByKeyboard(view, `${where} has no view "${view}" to change to.`);
	}

	/**
	 * The position, in the page's memory, of the controller of the one base on screen at a place; or, given
	 * which one, of that one of the bases on screen at the place, counted from 1 from the top of the window.
	 */
	private async onScreenAt(place: Place, which?: number): Promise<number> {
		if (which !== undefined) {
			const [chosen] = (await this.everyOnScreenAt(place)).slice(which - 1);
			if (chosen === undefined) {
				throw new Error(`${describePlace(place)} has fewer than ${which} live views on screen.`);
			}
			return chosen;
		}
		const onScreen = await this.everyOnScreenAt(place);
		const [only] = onScreen;
		if (onScreen.length !== 1 || only === undefined) {
			throw new Error(`${describePlace(place)} has ${onScreen.length} live views on screen, not one.`);
		}
		return only;
	}

	/** The positions, in the page's memory, of the controllers of every base on screen at a place, from the top of the window down. */
	private async everyOnScreenAt(place: Place): Promise<number[]> {
		return (await this.findLiveViews())
			.filter((candidate) => candidate.onScreen && isDeepStrictEqual(candidate.place, place))
			.sort((one, other) => one.top - other.top)
			.map(({ found }) => found);
	}

	/** Finds every live view, and leaves its controller in the page's memory for the step that asked. */
	private async findLiveViews(): Promise<FoundView[]> {
		const found = await browser.executeObsidian(({ app, obsidian }) => {
			// The one discovery technique, for tabs, embeds and bases written in notes alike: every
			// controller listens for changes of the vault's settings, and the vault keeps each
			// listener together with the object it belongs to.
			const listeners = (app.vault as unknown as { _: Record<string, { ctx?: unknown }[] | undefined> })._['config-changed'] ?? [];
			const isController = (candidate: unknown): candidate is BasesController => {
				const controller = candidate as Partial<BasesController> | null | undefined;
				return (
					!!controller &&
					typeof controller.applySearchQuery === 'function' &&
					controller.results instanceof Map &&
					controller.viewContainerEl instanceof HTMLElement
				);
			};

			const noteViews: MarkdownView[] = [];
			app.workspace.iterateAllLeaves((leaf) => {
				if (leaf.view instanceof obsidian.MarkdownView) {
					noteViews.push(leaf.view);
				}
			});
			// The first line of a base written in a note, also inside a quote or a list item.
			const startsBlock = (line: string): boolean => /^(?:`{3,}|~{3,})\s*base\s*$/.test(line.replace(/^[\s>]*(?:[-*+]\s+|\d+[.)]\s+)?/, ''));
			const writtenPosition = (noteView: MarkdownView, hostEl: Element, internals: NoteViewInternals, reading: boolean): number | null => {
				// A base written in the note: find the line its rendered block starts at, then count
				// the bases written above that line and those before it inside the same block.
				let line: number;
				let blockEl: Element | null;
				if (reading) {
					const section = internals.previewMode.renderer.sections.find((candidate) => candidate.el.contains(hostEl));
					if (!section) {
						return null;
					}
					line = section.start.line;
					blockEl = section.el;
				} else {
					const editor = internals.editor.cm;
					line = editor.state.doc.lineAt(editor.posAtDOM(hostEl)).number - 1;
					blockEl = hostEl.closest('.cm-embed-block');
				}
				const above = noteView.data
					.split('\n')
					.slice(0, line)
					.filter(startsBlock).length;
				const before = blockEl ? Array.from(blockEl.querySelectorAll('.block-language-base')).indexOf(hostEl) : 0;
				return above + before + 1;
			};

			const controllers: BasesController[] = [];
			(window as unknown as PageMemory).basesFound = controllers;
			const views: {
				found: number;
				baseFile: string | null;
				hostNote: string | null;
				position: number | null;
				view: string;
				noteMode: 'reading' | 'editing' | null;
				onScreen: boolean;
				top: number;
			}[] = [];
			const recordView = (controller: unknown): void => {
				// A controller whose tab is in the background can be out of the document; it is not reported.
				if (!isController(controller) || !controller.viewContainerEl.isConnected) {
					return;
				}
				const viewEl = controller.viewContainerEl;
				const view = controller.viewName;
				const onScreen = viewEl.isShown();
				const { top } = viewEl.getBoundingClientRect();
				const baseFile = controller.query?.file?.path ?? null;
				const found = controllers.length;

				// A base shown inside a note sits in an element Bases marks as an embed.
				const hostEl = viewEl.closest('.bases-embed');
				if (!hostEl) {
					if (baseFile) {
						controllers.push(controller);
						views.push({ found, baseFile, hostNote: null, position: null, view, noteMode: null, onScreen, top });
					}
					return;
				}

				// The host note: the controller was given it as its current file when it was made.
				const hostNote = controller.currentFile?.path ?? null;
				const noteView = noteViews.find((candidate) => candidate.containerEl.contains(viewEl));
				if (!hostNote || !noteView) {
					return;
				}
				const internals = noteView as unknown as NoteViewInternals;
				const reading = internals.previewMode.containerEl.contains(viewEl);
				const noteMode = reading ? 'reading' : 'editing';
				if (baseFile) {
					controllers.push(controller);
					views.push({ found, baseFile, hostNote, position: null, view, noteMode, onScreen, top });
					return;
				}

				const position = writtenPosition(noteView, hostEl, internals, reading);
				if (position === null) return;
				controllers.push(controller);
				views.push({ found, baseFile: null, hostNote, position, view, noteMode, onScreen, top });
			};
			for (const { ctx } of listeners) recordView(ctx);
			return views;
		});

		return found.map(({ found: memoryPosition, baseFile, hostNote, position, view, noteMode, onScreen, top }) => {
			const shown = { found: memoryPosition, top, view, onScreen, ...(noteMode ? { noteMode } : {}) };
			if (hostNote === null) {
				return { place: { base: nameOf(baseFile ?? '') }, ...shown };
			}
			if (baseFile !== null) {
				return { place: { note: nameOf(hostNote), base: nameOf(baseFile) }, ...shown };
			}
			return { place: { note: nameOf(hostNote), writtenBase: position ?? 0 }, ...shown };
		});
	}

	async writeBase(name: string, base: BaseDescription): Promise<void> {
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
			baseFileOf(base),
		);
	}

	async notesShownIn(base: string, view: string): Promise<string[]> {
		await this.openBase(base);

		// Read what is on screen, in one step so a redraw cannot be caught half way.
		// Relies on undocumented Bases markup: the view element carries its name and its type, and
		// each type draws its files as `FILES_DRAWN` says.
		const shown = await browser.executeObsidian(({ app, obsidian }, viewName, drawn) => {
			const tab = app.workspace.getActiveViewOfType(obsidian.ItemView);
			const viewEls = Array.from(tab?.containerEl.querySelectorAll<HTMLElement>('.bases-view') ?? []);
			const viewEl = viewEls.find((el) => el.dataset.viewName === viewName);
			if (!viewEl) {
				// What the tab in front shows instead, for whoever has to find out why the view was not there.
				const file = app.workspace.getActiveFile()?.path;
				const fileDescription = file ? ` of "${file}"` : '';
				const error = tab?.containerEl.querySelector<HTMLElement>('.bases-error');
				return {
					instead: [
						tab ? `the tab in front shows "${tab.getViewType()}"${fileDescription}` : 'no tab is in front',
						`views named ${viewEls.map((el) => JSON.stringify(el.dataset.viewName ?? '')).join(', ') || 'none'}`,
						...(error?.isShown() ? [`and says "${error.innerText.trim()}"`] : []),
					].join(', '),
				};
			}
			const type = viewEl.dataset.viewType ?? '';
			const how = drawn[type];
			if (!how) {
				return { unread: type };
			}
			return {
				files: Array.from(viewEl.querySelectorAll<HTMLElement>(how.entry)).map((entry) => {
					const nameEl = how.name === null ? entry : entry.querySelector<HTMLElement>(how.name);
					const name = (how.as === 'link' ? nameEl?.dataset.href : nameEl?.textContent?.trim()) ?? '';
					return how.as === 'shown name' && name !== '' && !name.includes('.') ? `${name}.md` : name;
				}),
			};
		}, view, FILES_DRAWN);

		if ('instead' in shown) {
			throw new Error(`The view "${view}" of the base "${base}" is not on screen: ${shown.instead}.`);
		}
		if ('unread' in shown) {
			throw new Error(`The view "${view}" of the base "${base}" is of the type "${shown.unread}", whose notes the driver cannot read.`);
		}
		return noteNames(shown.files);
	}

	async basesControlsOutOfSightIn(base: string, view: string): Promise<string[]> {
		await this.showView(base, view);
		// Relies on undocumented Bases markup: each of its controls is an item of the toolbar, named by a class of its own.
		return browser.execute((selector) => {
			const items = Array.from(document.querySelectorAll<HTMLElement>(selector));
			return items
				.filter((item) => item.getClientRects().length > 0)
				.filter((item) => {
					const { left, right, top, bottom, width, height } = item.getBoundingClientRect();
					const within = width > 0 && height > 0 && left >= 0 && top >= 0 && right <= window.innerWidth && bottom <= window.innerHeight;
					// What a press in the middle of the control would land on.
					const pressed = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
					return !(within && pressed !== null && item.contains(pressed));
				})
				.map((item) => {
					const name = Array.from(item.classList).find((one) => one !== 'bases-toolbar-item') ?? 'bases-toolbar-item';
					const shown = item.innerText.trim() || item.querySelector('[aria-label]')?.getAttribute('aria-label') || '';
					return shown ? `${name} ("${shown}")` : name;
				});
		}, `${ACTIVE_TAB} .bases-toolbar > .bases-toolbar-item`);
	}

	async notesShownInEachPaneOf(base: string, view: string): Promise<string[][]> {
		// All panes are read in one step, so that they are compared as they are at one moment.
		const shownFiles = await browser.executeObsidian(
			({ app, obsidian }, path, viewName, drawn) =>
				app.workspace
					.getLeavesOfType('bases')
					.filter((leaf) => leaf.view instanceof obsidian.FileView && leaf.view.file?.path === path)
					.map((leaf) => {
						const viewEl = Array.from(leaf.view.containerEl.querySelectorAll<HTMLElement>('.bases-view')).find(
							(el) => el.dataset.viewName === viewName,
						);
						const how = drawn[viewEl?.dataset.viewType ?? ''];
						return viewEl && how
							? Array.from(viewEl.querySelectorAll<HTMLElement>(how.entry)).map((entry) => {
									const nameEl = how.name === null ? entry : entry.querySelector<HTMLElement>(how.name);
									const name = (how.as === 'link' ? nameEl?.dataset.href : nameEl?.textContent?.trim()) ?? '';
									return how.as === 'shown name' && name !== '' && !name.includes('.') ? `${name}.md` : name;
								})
							: null;
					}),
			basePath(base),
			view,
			FILES_DRAWN,
		);
		return shownFiles.map((files) => {
			if (files === null) {
				throw new Error(`The view "${view}" is not on screen, in a type whose notes the driver can read, in every pane the base "${base}" is open in.`);
			}
			return noteNames(files);
		});
	}

	async groupsShownIn(base: string, view: string): Promise<string[]> {
		await this.showView(base, view);
		// Each group of a table starts with a heading that holds the grouped property and the value of the group, and
		// so does each column of a board. A board keeps one more column out of sight, which it measures its columns
		// and cards by, with a made-up value. In one step, so a redraw cannot be caught half way.
		return browser.execute(
			(selector) =>
				Array.from(document.querySelectorAll(selector))
					.filter((value) => value.closest<HTMLElement>('.bases-kanban-column')?.style.opacity !== '0')
					.map((value) => value.textContent.trim()),
			`${ACTIVE_TAB} .bases-view[data-view-name=${JSON.stringify(view)}] .bases-group-heading .bases-group-value`,
		);
	}

	async resultCountShownIn(base: string, view: string): Promise<number> {
		await this.showView(base, view);
		// The second item of the toolbar of a base: a button whose label is the count with a word after it.
		return numberShownIn(
			`${ACTIVE_TAB} .bases-toolbar-result-count .text-button-label`,
			`The view "${view}" of the base "${base}" shows no number of results.`,
		);
	}

	async noteCountShownIn(base: string, view: string): Promise<number> {
		await this.showView(base, view);
		// The last row of the table holds the summaries of the whole view, one for each column.
		return numberShownIn(
			`${ACTIVE_TAB} .bases-view[data-view-name=${JSON.stringify(view)}] .bases-table-footer .summary-function-value`,
			`The view "${view}" of the base "${base}" shows no count of its notes.`,
		);
	}

	async problemsShownWith(base: string): Promise<string[]> {
		await this.openBase(base);
		// Bases reports a base it cannot read in an element of its own, which it shows in the place of
		// the view, and a filter that fails on a note in a notice. Both in one step, as for the notes.
		return browser.execute((tab, notices) => {
			const problems: string[] = [];
			const inPlaceOfView = document.querySelector<HTMLElement>(`${tab} .bases-error`);
			if (inPlaceOfView?.isShown()) {
				problems.push(inPlaceOfView.innerText.trim());
			}
			for (const notice of Array.from(document.querySelectorAll<HTMLElement>(notices))) {
				problems.push(notice.innerText.trim());
			}
			return problems;
		}, ACTIVE_TAB, NOTICE);
	}

	async openNoteListedIn(base: string, view: string, note: string): Promise<void> {
		await this.showView(base, view);
		// A click on the link of a note opens the note in the same tab.
		await click(
			`${ACTIVE_TAB} .bases-view[data-view-name=${JSON.stringify(view)}] .bases-tbody .bases-tr ` +
				`[data-property="file.name"] .internal-link[data-href=${JSON.stringify(notePath(note))}]`,
			`The view "${view}" of the base "${base}" lists no note "${note}" to open.`,
		);
	}

	async goBackInTab(): Promise<void> {
		// The first of the two buttons in the header of a tab goes back; labels follow the system language.
		await click(`${ACTIVE_TAB} .view-header-nav-buttons > button:first-child`, 'The tab in front has no way back.');
	}

	async notesMeeting(base: string, view: string, criteria: string): Promise<string[]> {
		await this.openBase(base);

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

	async judgeCriteria(base: string, view: string, criteria: string): Promise<CriteriaJudgement> {
		await this.openBase(base);

		const judgement = await browser.executeObsidian(
			({ app, obsidian }, viewName, expression): CriteriaJudgement | null => {
				const tab = app.workspace.getActiveViewOfType(obsidian.ItemView) as { controller?: BasesController } | null;
				const controller = tab?.controller;
				// Criteria that fail are only found out by judging a note, so the view must hold one.
				if (!controller?.query || controller.viewName !== viewName || controller.results.size === 0) {
					return null;
				}
				const filter = (controller.query.constructor as unknown as BasesQueryClass).parse({ filters: expression }).filters;
				// Unreadable: reading the criteria does not throw; the filter it gives says so when asked.
				if (filter.hasError()) {
					const parseError = filter.rule?.formula?.parseError;
					const detail = parseError instanceof Error ? parseError.message : parseError;
					const problem = typeof detail === 'string' ? detail : '';
					return { verdict: 'unreadable', problem };
				}
				// Failing: the filter throws when a note is judged with it.
				for (const entry of controller.results.values()) {
					try {
						filter.test(entry);
					} catch (error) {
						return { verdict: 'failing', problem: error instanceof Error ? error.message : String(error) };
					}
				}
				return { verdict: 'sound' };
			},
			view,
			criteria,
		);

		if (judgement === null) {
			throw new Error(`The view "${view}" of the base "${base}" is not on screen with notes to judge.`);
		}
		return judgement;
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

	async sortViewByNoteNameAt(place: Place): Promise<void> {
		const where = describePlace(place);
		const found = await this.onScreenAt(place);
		// Bases' own controls, as in a tab: the Sort button of the toolbar of the place, the property picker of the
		// first sort row, then the file name entry of the list it opens.
		const sortButton = await browser.execute((position) => {
			const toolbar = (window as unknown as PageMemory).basesFound?.[position]?.viewHeaderEl;
			return toolbar?.querySelector<HTMLElement>('.bases-toolbar-sort-menu .text-icon-button') ?? null;
		}, found);
		if (sortButton === null) {
			throw new Error(`${where} has no sort control.`);
		}
		await browser.$(sortButton).click();
		await click('.menu.bases-toolbar-sort-menu .bases-sort-property', `The sort control of ${where} offers no property to sort by.`);
		await click(
			'//div[contains(@class,"suggestion-container")]//div[contains(@class,"suggestion-item")][.//span[normalize-space()="file.name"]]',
			`The sort control of ${where} does not offer the note name.`,
		);
		await closeMenus();
	}

	async showPropertyAsColumn(base: string, view: string, property: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.showView(base, view);

		// Bases' own controls: the Properties button of the toolbar, then the box of the property in the list it opens.
		await click(`${ACTIVE_TAB} .bases-toolbar-properties-menu .text-icon-button`, `The properties control of ${where} was not found.`);
		await click(`${propertyInPropertiesMenu(property)}//input[@type="checkbox"]`, `The properties control of ${where} does not offer the property "${property}".`);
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

	async hideColumnOfBoard(base: string, view: string, group: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.showView(base, view);
		// Bases' own controls: the menu a column of a board opens when it is clicked with the other button, then "Hide column" in it.
		await clickOnceClickable(
			async () => {
				const headers = await browser.$$(`${ACTIVE_TAB} .bases-view[data-view-name=${JSON.stringify(view)}] .bases-kanban-column-header`).getElements();
				for (const header of headers) {
					if ((await header.$('.bases-group-value').getText()).trim() === group) {
						return header;
					}
				}
				return null;
			},
			`The board ${where} shows no column "${group}".`,
			(header) => header.click({ button: 'right' }),
		);
		await click(`${ACTIONS_MENU} .menu-item:has(.lucide-eye-off)`, `The menu of the column "${group}" of ${where} does not offer to hide it.`);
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

	async changeTagAskedForInViewFilter(base: string, view: string, tag: string, newTag: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.showView(base, view);
		// Bases' own controls: the Filter button of the toolbar, and in the editor it opens the part for
		// this view, which comes second; there a condition on tags shows each tag as a pill, beside a box to type another in.
		await click(`${ACTIVE_TAB} .bases-toolbar-filter-menu .text-icon-button`, `The filter editor of ${where} was not found.`);
		const rows = '.menu.bases-toolbar-filter-menu .bases-toolbar-section:nth-child(2) .filter-row';
		await browser.waitUntil(() => browser.execute((selector) => document.querySelector(selector) !== null, rows), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The filter editor of ${where} shows no condition of the view.`,
		});
		// The cross of the pill of the tag, and the box of the same condition: found once, since the pill is gone after the cross.
		const found = await browser.execute(
			(selector, wanted) => {
				for (const row of Array.from(document.querySelectorAll(selector))) {
					const pill = Array.from(row.querySelectorAll('.multi-select-pill')).find((one) => one.querySelector('.multi-select-pill-content')?.textContent.trim() === wanted);
					const cross = pill?.querySelector<HTMLElement>('.multi-select-pill-remove-button');
					const box = row.querySelector<HTMLElement>('.multi-select-input');
					if (cross && box) {
						return { cross, box };
					}
				}
				return null;
			},
			rows,
			tag,
		);
		if (found === null) {
			throw new Error(`The filter editor of ${where} shows no condition that asks for the tag "${tag}".`);
		}
		const cross = browser.$(found.cross);
		await cross.waitForClickable({ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `The tag "${tag}" cannot be taken out of the condition in the filter editor of ${where}.` });
		await cross.click();
		const box = browser.$(found.box);
		await box.waitForClickable({ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `The condition in the filter editor of ${where} has no box to type a tag in.` });
		await box.click();
		await typeKeys(newTag);
		await browser.keys(ENTER_KEY);
		await browser.waitUntil(
			() =>
				browser.execute(
					(selector, wanted) => Array.from(document.querySelectorAll(`${selector} .multi-select-pill-content`)).some((pill) => pill.textContent.trim() === wanted),
					rows,
					newTag,
				),
			{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `The filter editor of ${where} did not take the tag "${newTag}".` },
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
			views: (file.views ?? []).map((view) => ({
				name: view.name,
				layout: view.type,
				sorted: (view.sort ?? []).length > 0,
				columns: view.order ?? [],
				filter: view.filters ?? null,
				offers: (view.quickFilters ?? []).map(({ caption, pinned }) => ({ caption, pinned })),
			})),
		};
	}

	async writeBaseHolding(name: string, content: Record<string, unknown>): Promise<void> {
		await browser.executeObsidian(
			async ({ app, obsidian }, path, data) => {
				// Written the way Bases writes a base: Obsidian's own writing of YAML.
				const text = obsidian.stringifyYaml(JSON.parse(data));
				const existing = app.vault.getFileByPath(path);
				if (existing) {
					await app.vault.process(existing, () => text);
				} else {
					await app.vault.create(path, text);
				}
			},
			basePath(name),
			// As text: a map handed to the browser as a map arrives with its keys sorted, and the order of keys is part of a file.
			JSON.stringify(content),
		);
	}

	async contentOfBase(base: string): Promise<unknown> {
		const content = await browser.executeObsidian(async ({ app, obsidian }, path) => {
			// Read from disk, not from what an open tab holds in memory.
			if (!(await app.vault.adapter.exists(path))) {
				return null;
			}
			// As text, for the same reason: a map handed back as a map arrives with its keys sorted.
			return JSON.stringify(obsidian.parseYaml(await app.vault.adapter.read(path)));
		}, basePath(base));
		return content === null ? null : (JSON.parse(content) as unknown);
	}

	async bytesOfBase(base: string): Promise<Uint8Array> {
		// Straight from the disk of the sandbox vault, past Obsidian and whatever it holds in memory.
		try {
			return await readFile(path.join(obsidianPage.getVaultPath(), basePath(base)));
		} catch (cause) {
			throw new Error(`The file of the base "${base}" cannot be read from disk.`, { cause });
		}
	}

	async bytesOfNote(note: string): Promise<Uint8Array> {
		// Straight from the disk of the sandbox vault, past Obsidian and whatever it holds in memory.
		try {
			return await readFile(path.join(obsidianPage.getVaultPath(), notePath(note)));
		} catch (cause) {
			throw new Error(`The file of the note "${note}" cannot be read from disk.`, { cause });
		}
	}

	async writtenBaseOnDisk(note: string, position: number): Promise<{ content: unknown; before: string; after: string }> {
		const text = Buffer.from(await this.bytesOfNote(note)).toString('utf8');
		const lines = text.split('\n');
		const starts = lines.flatMap((line, at) => (startsWrittenBase(line) ? [at] : []));
		const start = starts[position - 1];
		if (start === undefined) {
			throw new Error(`The note "${note}" holds ${starts.length} bases written in it, not ${position}.`);
		}
		// The block ends at the first line after its start that closes a fence.
		const end = lines.findIndex((line, at) => at > start && /^[\s>]*(?:`{3,}|~{3,})\s*$/.test(line));
		if (end === -1) {
			throw new Error(`Base ${position} written in the note "${note}" is not closed.`);
		}
		// Read as Bases reads it: leading tabs as four spaces each. As text: a map handed back as a map arrives with its keys sorted.
		const yaml = lines
			.slice(start + 1, end)
			.map((line) => line.replace(/^\t+/, (tabs) => '    '.repeat(tabs.length)))
			.join('\n');
		const content = await browser.executeObsidian(({ obsidian }, source) => JSON.stringify(obsidian.parseYaml(source) ?? null), yaml);
		return {
			content: JSON.parse(content) as unknown,
			before: lines.slice(0, start).join('\n'),
			after: lines.slice(end + 1).join('\n'),
		};
	}

	async saveViewFilterAsQuickFilter(base: string, view: string, caption: string, condition?: string): Promise<void> {
		await this.askToSaveViewFilter(base, view, condition);
		await this.saveAsCaptionAsked(caption);
	}

	async saveViewFilterAsQuickFilterAt(place: Place, caption: string): Promise<void> {
		const where = lowerFirst(describePlace(place));
		await this.openActionsOfViewAt(place);
		await click(menuItem(SAVE_FILTER_ACTION), `The actions of quick filters of ${where} do not offer to save its filter.`);
		await answerWhatToSave(where, undefined, (wanted, offered) =>
			click(`${CHOOSER} .suggestion-item:nth-child(${offered.indexOf(wanted) + 1})`, `What asks what to save of the filter of ${where} cannot be chosen from.`),
		);
		await this.saveAsCaptionAsked(caption);
	}

	/** Types the caption where it is asked for and saves, and returns once what asked has gone. */
	private async saveAsCaptionAsked(caption: string): Promise<void> {
		await this.typeCaptionAsked(caption);
		await this.saveCaptionAsked();
		await browser.waitUntil(async () => !(await browser.$(CAPTION_PROMPT).isExisting()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'What asked for the caption of a quick filter stayed open after the button that saves.',
		});
	}

	async askToSaveViewFilter(base: string, view: string, condition?: string): Promise<void> {
		const where = await this.takeActionThatSavesFilter(base, view);
		await answerWhatToSave(where, condition, (wanted, offered) =>
			click(`${CHOOSER} .suggestion-item:nth-child(${offered.indexOf(wanted) + 1})`, `What asks what to save of the filter of ${where} cannot be chosen from.`),
		);
	}

	async tryToSaveViewFilter(base: string, view: string): Promise<{ withheld: boolean; says: string | null }> {
		const where = await this.openQuickFilterActions(base, view);
		const shown = await browser.execute(
			(menu, title) => {
				const entries = Array.from(document.querySelectorAll<HTMLElement>(`${menu} .menu-item`));
				const action = entries.find((entry) => entry.querySelector('.menu-item-title')?.textContent.trim() === title);
				if (!action) {
					return null;
				}
				// Why an action cannot be taken is said in words right under it, in an entry that is words only.
				const under = action.nextElementSibling;
				const words = under instanceof HTMLElement && under.matches('.menu-item.is-label') ? under.innerText.trim() : '';
				return { withheld: action.matches('.is-disabled'), says: words === '' ? null : words };
			},
			ACTIONS_MENU,
			SAVE_FILTER_ACTION,
		);
		if (!shown) {
			throw new Error(`The actions of quick filters of ${where} do not show the one that saves its filter.`);
		}
		// Pressed all the same, as by a user who does not read.
		await click(menuItem(SAVE_FILTER_ACTION), `The action that saves the filter of ${where} cannot be pressed.`);
		return shown;
	}

	async somethingAsks(): Promise<boolean> {
		return browser.execute(() => document.querySelector('body > .modal-container') !== null);
	}

	async whatToSaveAskedOfViewFilter(base: string, view: string): Promise<string[] | null> {
		const where = await this.takeActionThatSavesFilter(base, view);
		await browser.waitUntil(async () => (await atRest(CHOOSER)) || (await captionAsked()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `Nothing asked what to save of the filter of ${where}, or for the caption to save it as.`,
		});
		return (await browser.$(CHOOSER).isExisting()) ? offeredToChoose() : null;
	}

	/**
	 * Opens the actions of quick filters in search and takes the
	 * one that saves the filter of the view, as a user does. Returns the view in words, for
	 * whoever has to say what went wrong after.
	 */
	private async takeActionThatSavesFilter(base: string, view: string): Promise<string> {
		const where = await this.openQuickFilterActions(base, view);
		await click(menuItem(SAVE_FILTER_ACTION), `The actions of quick filters of ${where} do not offer to save its filter.`);
		return where;
	}

	async openActionsOfView(base: string, view: string): Promise<void> {
		await this.openQuickFilterActions(base, view);
	}

	async openActionsOfViewAt(place: Place): Promise<void> {
		await this.openQuickFilterListAt(place);
		await this.openViewActionsInSearch(lowerFirst(describePlace(place)));
	}

	private async openQuickFilterListAt(place: Place): Promise<void> {
		await clickOnceClickable(
			() => this.controlInHeaderAt(place, undefined, LIST_CONTROL_OF_PLACE),
			`${describePlace(place)} shows no control that opens its list of quick filters.`,
		);
		await quickFilterListOpened(`the view of ${lowerFirst(describePlace(place))}`);
	}

	async askToAddQuickFilterToView(base: string, view: string): Promise<void> {
		await this.takeActionThatAddsQuickFilter(await this.openQuickFilterActions(base, view));
	}

	async askToAddQuickFilterToViewAt(place: Place): Promise<void> {
		await this.openActionsOfViewAt(place);
		await this.takeActionThatAddsQuickFilter(lowerFirst(describePlace(place)));
	}

	/** Takes, from the actions of quick filters of a view, which are open, the one that adds a quick filter to the view, and waits for what asks which. */
	private async takeActionThatAddsQuickFilter(where: string): Promise<void> {
		await click(menuItem(ADD_TO_VIEW_ACTION), `The actions of quick filters of ${where} do not offer to add a quick filter to it.`);
		await browser.waitUntil(() => atRest(CHOOSER), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `Nothing asked which quick filter to add to ${where}.` });
	}

	async quickFiltersOfferedToAdd(): Promise<string[] | null> {
		return (await browser.$(CHOOSER).isExisting()) ? offeredToChoose() : null;
	}

	async chooseQuickFilterToAdd(caption: string): Promise<void> {
		const offered = await this.quickFiltersOfferedToAdd();
		if (offered === null) {
			throw new Error('Nothing asks which quick filter to add to a view.');
		}
		if (!offered.includes(caption)) {
			throw new Error(`What asks which quick filter to add to a view does not offer "${caption}"; it offers ${quotedChoices(offered)}.`);
		}
		await click(`${CHOOSER} .suggestion-item:nth-child(${offered.indexOf(caption) + 1})`, 'What asks which quick filter to add to a view cannot be chosen from.');
		await browser.waitUntil(async () => !(await browser.$(CHOOSER).isExisting()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'What asks which quick filter to add to a view stayed open after one was chosen.',
		});
	}

	private async openQuickFilterActions(base: string, view: string): Promise<string> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.openQuickFilterList(base, view);
		await this.openViewActionsInSearch(where);
		return where;
	}

	private async openViewActionsInSearch(where: string): Promise<void> {
		await click(ACTIONS_BUTTON, `Search shows no quick filter actions for ${where}.`);
		// On a phone the outgoing list and incoming menu can be on screen together.
		await browser.waitUntil(async () => !(await this.quickFilterListOpen()) && (await atRest(ACTIONS_MENU)), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `Search did not give way to the quick filter actions for ${where}.`,
		});
	}

	async typeCaptionAsked(text: string): Promise<void> {
		if (!(await keyboardIsOn(CAPTION_BOX))) {
			throw new Error('Nothing asks for the caption of a quick filter with the keyboard in its box.');
		}
		await typeKeys(text);
	}

	async typeCaptionAskedInPlace(text: string): Promise<void> {
		if (!(await keyboardIsOn(CAPTION_BOX))) {
			throw new Error('Nothing asks for the caption of a quick filter with the keyboard in its box.');
		}
		// The keys that select all a box holds: what is typed next takes its place.
		await browser.keys([CONTROL_KEY, 'a']);
		await typeKeys(text);
	}

	async saveCaptionAsked(): Promise<void> {
		await click(`${CAPTION_PROMPT} button.mod-cta`, 'Nothing asks for the caption of a quick filter with a button that saves.');
	}

	async captionAsked(): Promise<{ says: string | null; holds: string } | null> {
		return browser.execute(
			(prompt, problem) => {
				const asking = document.querySelector(prompt);
				if (asking === null) {
					return null;
				}
				// What is said is what is drawn: words that are there and hidden are not said.
				const said = asking.querySelector<HTMLElement>(problem);
				const words = said?.isShown() ? said.innerText.trim() : '';
				return { says: words === '' ? null : words, holds: asking.querySelector<HTMLInputElement>('input[type="text"]')?.value ?? '' };
			},
			CAPTION_PROMPT,
			CAPTION_PROBLEM,
		);
	}

	async openActionsOfQuickFilter(base: string, view: string, caption: string): Promise<void> {
		if (!(await this.quickFilterListOpen())) {
			await this.openQuickFilterList(base, view);
		}
		await this.openActionsInRowOf(caption, `the quick filter "${caption}" in the view "${view}" of the base "${base}"`);
	}

	/** Opens the actions of a quick filter with the button in its row of the list of quick filters, which is open. */
	private async openActionsInRowOf(caption: string, where: string): Promise<void> {
		// The button of the actions is in the row of the quick filter, which moves while the list does.
		const button = `${rowOfQuickFilter(caption)}//button[contains(@class,"quick-filters-row-actions")]`;
		const problem = `The list of quick filters shows no actions for ${where}.`;
		await browser.waitUntil(() => atRest(button), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: problem });
		await click(button, problem);
		// At the size of a phone Obsidian slides a menu up from the bottom edge: a click meant for an entry while it moves lands somewhere else.
		await browser.waitUntil(() => atRest(ACTIONS_MENU), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The button of the actions of ${where} opened no menu.`,
		});
	}

	async openActionsOfQuickFilterByKeyboard(caption: string): Promise<void> {
		await quickFilterPickedOutByKeyboard(caption);
		await browser.keys([SHIFT_KEY, ENTER_KEY]);
		await browser.waitUntil(() => atRest(ACTIONS_MENU), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The keys that open the actions of the quick filter picked out in the list opened no menu for "${caption}".`,
		});
	}

	async keysSaidInQuickFilterList(): Promise<{ keys: string; does: string }[]> {
		// Obsidian draws what a list says about its keys at its foot: the keys, and after them what they do.
		return browser.execute(
			(selector) =>
				Array.from(document.querySelectorAll<HTMLElement>(`${selector} .prompt-instructions .prompt-instruction`)).map((said) => {
					const keys = said.querySelector<HTMLElement>('.prompt-instruction-command')?.innerText.trim() ?? '';
					return { keys, does: said.innerText.trim().slice(keys.length).trim() };
				}),
			QUICK_FILTER_LIST,
		);
	}

	async openNewQuickFilter(base: string, view: string): Promise<void> {
		await this.openQuickFilterList(base, view);
		await click(`${QUICK_FILTER_LIST} button.quick-filters-new`, 'Search does not offer to create a quick filter.', (await this.runsAsOnAPhone()) ? tap : undefined);
	}

	async nameNewQuickFilter(caption: string): Promise<void> {
		await browser.waitUntil(() => atRest(PREVIEW), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: 'The quick filter draft did not open.' });
		await click(`${PREVIEW} .quick-filters-name input`, 'There is no box for the quick filter name.');
		await browser.keys([CONTROL_KEY, 'a']);
		await typeKeys(caption);
	}

	async describeDraft(description: string): Promise<void> {
		await this.dismissPropertySuggestions();
		await click(`${PREVIEW} textarea.quick-filters-description`, 'The draft has no description field.');
		await browser.keys([CONTROL_KEY, 'a']);
		if (description) await typeKeys(description);
		else await browser.keys('Backspace');
	}

	async addUnfinishedCondition(): Promise<void> {
		await click('//div[contains(@class,"quick-filters-preview")]//*[normalize-space(text())="Add filter"]', 'The native editor offers no new condition.');
	}

	async addPriorityCondition(priority: string): Promise<void> {
		await click(`${PREVIEW} .filter-property-select`, 'There is no property selector.');
		await click('//div[contains(@class,"suggestion-item")][.//*[normalize-space()="priority"]]', 'No priority property was offered.');
		await this.changePreviewPriority(priority);
	}

	async createFromDraft(): Promise<void> {
		await this.dismissPropertySuggestions();
		await click(`${PREVIEW} .modal-button-container .mod-cta`, 'The draft cannot be created.');
	}

	async saveSharedDraft(): Promise<void> {
		await this.dismissPropertySuggestions();
		await click(`${PREVIEW} .quick-filters-save-shared`, 'The edit offers no shared save.');
	}

	async forkDraft(): Promise<void> {
		await this.dismissPropertySuggestions();
		await click(`${PREVIEW} .quick-filters-fork`, 'The edit offers no way to save as new.');
	}

	async availabilityOptions(): Promise<string[]> {
		return browser.execute((selector) => Array.from(document.querySelectorAll(selector), (element) => element.textContent.trim()), `${PREVIEW} button`);
	}

	async chooseAvailability(option: 'This view' | 'All views' | 'Selected'): Promise<void> {
		await this.chooseInDraft(`//div[contains(@class,"quick-filters-options")]/button[.="${option}"]`, option);
	}

	async toggleDraftView(view: string): Promise<void> {
		await this.chooseInDraft(`//ul[contains(@class,"quick-filters-audience")]//label[.="${view}"]`, view);
	}

	private async chooseInDraft(selector: string, choice: string): Promise<void> {
		await this.dismissPropertySuggestions();
		await browser.execute((xpath) => {
			const node = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue;
			if (node instanceof HTMLElement) node.scrollIntoView({ block: 'center' });
		}, selector);
		await click(selector, `Cannot choose ${choice} in the draft.`);
	}

	async draftViews(): Promise<string[]> {
		return browser.execute((selector) => Array.from(document.querySelectorAll(selector), (element) => element.textContent), `${PREVIEW} .quick-filters-audience li:not(:has(input:not(:checked)))`);
	}

	async draftProblem(): Promise<string | null> {
		return browser.execute((selector) => document.querySelector(selector)?.textContent.trim() ?? null, `${PREVIEW} [role="alert"]`);
	}

	async changePreviewPriority(priority: string): Promise<void> {
		const value = `${PREVIEW} .filter-rhs-container [contenteditable="true"]`;
		await click(value, 'The preview has no editable priority value.');
		if (await this.runsAsOnAPhone()) {
			// Selecting the value on a phone opens the Advanced filter sheet over Cancel.
			const previous = await browser.$(value).getText();
			await browser.keys(END_KEY);
			for (let i = 0; i < previous.length; i++) await browser.keys('Backspace');
		} else {
			await browser.keys([CONTROL_KEY, 'a']);
		}
		await typeKeys(priority);
		await browser.keys(TAB_KEY);
	}

	async previewMatches(): Promise<{ summary: string; names: string[] } | null> {
		return browser.execute((selector) => {
			const preview = document.querySelector<HTMLElement>(selector);
			if (!preview?.isShown()) return null;
			return {
				summary: preview.querySelector('[role="status"]')?.textContent.trim() ?? '',
				names: Array.from(preview.querySelectorAll('.quick-filters-matches li'), (row) => row.textContent),
			};
		}, PREVIEW);
	}

	private async dismissPropertySuggestions(): Promise<void> {
		// A phone keeps the native property suggestions above the draft until the user taps outside them.
		const backdrop = browser.$('.suggestion-bg');
		if (await backdrop.isDisplayed()) {
			await backdrop.click({ x: 0, y: -Math.floor((await backdrop.getSize()).height / 2) + 8 });
		}
	}

	async cancelPreview(): Promise<void> {
		await this.dismissPropertySuggestions();
		await click(`${PREVIEW} .quick-filters-cancel`, 'Cannot cancel the preview.');
		await browser.waitUntil(async () => (await this.previewMatches()) === null, {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'The preview remained open after Cancel.',
		});
	}

	async takeActionShownByKeyboard(title: string): Promise<void> {
		// A menu of Obsidian has one of its entries picked out once an arrow key is pressed, and the arrow keys move that.
		const pickedOut = (): Promise<boolean> =>
			browser.execute((selector, wanted) => document.querySelector(selector)?.textContent.trim() === wanted, `${ACTIONS_MENU} .menu-item.selected .menu-item-title`, title);
		await pressUntil(pickedOut, DOWN_KEY);
		if (!(await pickedOut())) {
			throw new Error(`The action "${title}" was not reached with the keyboard in the menu that is open.`);
		}
		await browser.keys(ENTER_KEY);
	}

	async actionsShown(): Promise<{ title: string; withheld: boolean; says: string | null }[]> {
		// In one step, so that a menu that goes cannot be caught half way.
		return browser.execute((menu) => {
			const entries = Array.from(document.querySelectorAll<HTMLElement>(`${menu} .menu-item`));
			return entries
				.filter((entry) => !entry.matches('.is-label'))
				.map((entry) => {
					// Why an action cannot be taken is said in words right under it, in an entry that is words only.
					const under = entry.nextElementSibling;
					const words = under instanceof HTMLElement && under.matches('.menu-item.is-label') ? under.innerText.trim() : '';
					return {
						title: entry.querySelector('.menu-item-title')?.textContent.trim() ?? '',
						withheld: entry.matches('.is-disabled'),
						says: words === '' ? null : words,
					};
				});
		}, ACTIONS_MENU);
	}

	async dismissActionsShown(): Promise<void> {
		if (!(await browser.$(ACTIONS_MENU).isExisting())) {
			throw new Error('No menu is open over the window to dismiss.');
		}
		await browser.keys('Escape');
		await browser.waitUntil(async () => !(await browser.$(ACTIONS_MENU).isExisting()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'The menu stayed open after the key that dismisses a menu.',
		});
	}

	async openPillActions(base: string, view: string, caption: string, gesture: PillGesture): Promise<void> {
		await this.showView(base, view);
		if (gesture === 'keyboard') {
			if (!(await this.goBackThroughToolbarByKeyboard(base, () => keyboardIsOnToggle(caption)))) throw new Error(`Cannot reach ${caption} by keyboard.`);
			await browser.keys([SHIFT_KEY, F10_KEY]);
			return;
		}
		const pill = await browser.$(toggleOf(caption)).getElement();
		await pill.waitForClickable({ timeout: CONTROL_TIMEOUT_MS });
		if (gesture === 'right-click') await pill.click({ button: 'right' });
		else await browser.action('pointer', { parameters: { pointerType: 'touch' } }).move({ origin: pill }).down().pause(750).up().perform();
	}

	async takeActionOnQuickFilter(base: string, view: string, caption: string, action: QuickFilterAction): Promise<void> {
		await this.openActionsOfQuickFilter(base, view, caption);
		await this.takeActionOfQuickFilter(caption, action, `the quick filter "${caption}" in the view "${view}" of the base "${base}"`);
	}

	async takeActionOnQuickFilterAt(place: Place, caption: string, action: QuickFilterAction): Promise<void> {
		const where = `the quick filter "${caption}" of ${lowerFirst(describePlace(place))}`;
		if (!(await this.quickFilterListOpen())) {
			await this.openQuickFilterListAt(place);
		}
		await this.openActionsInRowOf(caption, where);
		await this.takeActionOfQuickFilter(caption, action, where);
	}

	/** Wait for the action menu to close after removal. Other actions also dismiss the list. */
	private async takeActionOfQuickFilter(caption: string, action: QuickFilterAction, where: string): Promise<void> {
		const item = menuItem(QUICK_FILTER_ACTIONS[action]);
		const problem = `The actions of ${where} do not offer to ${action} it.`;
		if (await this.runsAsOnAPhone()) {
			// The sheet and its entries can settle separately. Target the actual entry with a finger.
			await browser.waitUntil(() => atRest(item), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: problem });
			await click(item, problem, tap);
		} else {
			await click(item, problem);
		}
		if (action === 'edit') {
			await browser.waitUntil(() => atRest(PREVIEW), {
				timeout: CONTROL_TIMEOUT_MS,
				timeoutMsg: `Edit did not open a draft for ${where}.`,
			});
		}
		if (action === 'remove') {
			await browser.waitUntil(async () => !(await browser.$(ACTIONS_MENU).isExisting()), {
				timeout: CONTROL_TIMEOUT_MS,
				timeoutMsg: `The menu stayed open after removing "${caption}".`,
			});
			return;
		}
		// At the size of a phone Obsidian slides the list away, and while it goes
		// it is still there: a next step would take it for a list that is open, and look in it for rows that are going.
		await browser.waitUntil(async () => !(await this.quickFilterListOpen()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The list of quick filters stayed open after the action to ${action} the quick filter "${caption}" was taken.`,
		});
	}

	async discardCopy(base: string, view: string): Promise<void> {
		await this.showView(base, view);
		await click(`${EDITING_BANNER} button.quick-filters-editing-discard`, `The view "${view}" of the base "${base}" shows no button that discards the copy of the quick filter that is being edited.`);
	}

	async saveCopyOverByKeyboard(base: string, view: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.showView(base, view);
		const saveOver = `${EDITING_BANNER} button.quick-filters-editing-save`;
		if (!(await this.goBackThroughToolbarByKeyboard(base, () => keyboardIsOn(saveOver)))) {
			throw new Error(`The button that saves a copy over the quick filter that is being edited in ${where} was not reached with the keyboard.`);
		}
		// A key that presses a button.
		await browser.keys(ENTER_KEY);
		await browser.waitUntil(() => captionAsked(), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `Nothing asked for the caption to save the copy in ${where} under.` });
		await browser.keys(ENTER_KEY);
		await browser.waitUntil(() => atRest(CONFIRMATION), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: 'Nothing asks whether to replace a quick filter.' });
		// The keyboard starts on the button that does not replace; the one that replaces is a stop away.
		const replace = `${CONFIRMATION} button.mod-destructive`;
		await pressUntil(() => keyboardIsOn(replace), [SHIFT_KEY, TAB_KEY]);
		if (!(await keyboardIsOn(replace))) {
			throw new Error('The button that replaces was not reached with the keyboard in what asks whether to replace a quick filter.');
		}
		await browser.keys(ENTER_KEY);
		await browser.waitUntil(async () => !(await browser.$(CONFIRMATION).isExisting()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'What asks whether to replace a quick filter stayed open after the key that presses its button.',
		});
	}

	async pressSaveCopyOver(base: string, view: string): Promise<void> {
		await this.showView(base, view);
		await click(`${EDITING_BANNER} button.quick-filters-editing-save`, `The view "${view}" of the base "${base}" shows no button that saves a copy over the quick filter that is being edited.`);
	}

	async askToSaveCopyOver(base: string, view: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.pressSaveCopyOver(base, view);
		await browser.waitUntil(async () => (await atRest(CHOOSER)) || (await captionAsked()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `Nothing asked what to save of the filter of ${where}, or for the caption to save it as.`,
		});
	}

	async whetherAsked(): Promise<string | null> {
		if (!(await atRest(CONFIRMATION))) {
			return null;
		}
		return browser.execute((selector) => document.querySelector<HTMLElement>(selector)?.innerText.trim() ?? null, CONFIRMATION);
	}

	async answerWhether(how: 'go ahead' | 'cancel' | 'key that confirms' | 'keys that go ahead'): Promise<void> {
		// What asks slides into place at the size of a phone: a click meant for a button of it while it moves lands somewhere else.
		await browser.waitUntil(() => atRest(CONFIRMATION), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'Nothing asks whether to go ahead with something.',
		});
		if (how === 'go ahead') {
			await click(`${CONFIRMATION} button.mod-destructive`, 'What asks whether to go ahead has no button that goes ahead.');
		} else if (how === 'cancel') {
			await click(`${CONFIRMATION} button:not(.mod-destructive)`, 'What asks whether to go ahead has no button that does not.');
		} else if (how === 'keys that go ahead') {
			// The keyboard starts on the button that does not go ahead; the one that does is a stop or more away.
			const goAhead = `${CONFIRMATION} button.mod-destructive`;
			await pressUntil(() => keyboardIsOn(goAhead), [SHIFT_KEY, TAB_KEY]);
			if (!(await keyboardIsOn(goAhead))) {
				throw new Error('The button that goes ahead was not reached with the keyboard in what asks whether to go ahead.');
			}
			await browser.keys(ENTER_KEY);
		} else {
			await browser.keys(ENTER_KEY);
		}
		await browser.waitUntil(async () => !(await browser.$(CONFIRMATION).isExisting()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'What asks whether to go ahead with something stayed open after it was answered.',
		});
	}

	async saveViewFilterAsQuickFilterByKeyboard(base: string, view: string, caption: string, condition?: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.reachQuickFilterSearch(base, view);
		await browser.keys([SHIFT_KEY, ENTER_KEY]);
		await browser.waitUntil(() => atRest(ACTIONS_MENU), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `Shift+Enter in search did not open quick filter actions for ${where}.`,
		});
		// A menu of Obsidian has one of its entries picked out once an arrow key is pressed, and the arrow keys move that.
		const pickedOut = (): Promise<boolean> =>
			browser.execute(
				(selector, wanted) => document.querySelector(selector)?.textContent.trim() === wanted,
				`${ACTIONS_MENU} .menu-item.selected .menu-item-title`,
				SAVE_FILTER_ACTION,
			);
		await pressUntil(pickedOut, DOWN_KEY);
		if (!(await pickedOut())) {
			throw new Error(`The action that saves the filter of ${where} was not reached with the keyboard in the menu of the actions of quick filters.`);
		}
		await browser.keys(ENTER_KEY);
		await answerWhatToSave(where, condition, async (wanted) => {
			// A list of Obsidian to choose from has one of its rows picked out, the first to begin with, and the arrow keys move that.
			const rowPickedOut = (): Promise<boolean> =>
				browser.execute(
					(selector, text) => document.querySelector<HTMLElement>(selector)?.innerText.trim() === text,
					`${CHOOSER} .suggestion-item.is-selected`,
					wanted,
				);
			await pressUntil(rowPickedOut, DOWN_KEY);
			if (!(await rowPickedOut())) {
				throw new Error(`"${wanted}" was not reached with the keyboard where it is asked what to save of the filter of ${where}.`);
			}
			await browser.keys(ENTER_KEY);
		});
		await typeKeys(caption);
		await browser.keys(ENTER_KEY);
		await browser.waitUntil(async () => !(await browser.$(CAPTION_PROMPT).isExisting()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'What asked for the caption of a quick filter stayed open after the key that confirms.',
		});
	}

	async switchOnQuickFilter(base: string, view: string, caption: string): Promise<void> {
		await this.clickToggle(base, view, caption);
	}

	async switchOffQuickFilter(base: string, view: string, caption: string): Promise<void> {
		// A user switches a quick filter off the way it was switched on: with a click on its toggle.
		await this.clickToggle(base, view, caption);
	}

	async tapQuickFilterToggle(base: string, view: string, caption: string): Promise<void> {
		await this.showView(base, view);
		await clickOnceClickable(
			async () => {
				const control = await browser.$(toggleOf(caption)).getElement();
				return control.elementId ? control : null;
			},
			`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`,
			tap,
		);
	}

	async quickFilterToggleSize(base: string, view: string, caption: string): Promise<{ width: number; height: number }> {
		await this.showView(base, view);
		const size = await browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			if (toggle === null) {
				return null;
			}
			const { width, height } = toggle.getBoundingClientRect();
			return { width, height };
		}, toggleOf(caption));
		if (size === null) {
			throw new Error(`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
		}
		return size;
	}

	async quickFilterTogglePosition(base: string, view: string, caption: string): Promise<{ left: number; top: number }> {
		await this.showView(base, view);
		const position = await browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			if (toggle === null) {
				return null;
			}
			const { left, top } = toggle.getBoundingClientRect();
			return { left, top };
		}, toggleOf(caption));
		if (position === null) {
			throw new Error(`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
		}
		return position;
	}

	async clickQuickFilterToggleAt(place: Place, caption: string, which?: number): Promise<void> {
		await clickOnceClickable(
			() => this.controlInHeaderAt(place, which, 'button.quick-filters-toggle', caption),
			`${describePlace(place)} shows no toggle for the quick filter "${caption}".`,
		);
	}

	/**
	 * A control in the header of the base on screen at a place, by selector and, when named, by its text:
	 * the header of the place itself, since a note can show several bases, each with its own. Looked for
	 * once: null when the place shows no such control, and a failure with why when the place itself is
	 * not on screen.
	 */
	private async controlInHeaderAt(place: Place, which: number | undefined, selector: string, named?: string): Promise<WebdriverIO.Element | null> {
		const found = await this.onScreenAt(place, which);
		const control = await browser.execute(
			(position, wanted, name) => {
				const header = (window as unknown as PageMemory).basesFound?.[position]?.viewHeaderEl.parentElement;
				const controls = Array.from(header?.querySelectorAll<HTMLElement>(wanted) ?? []);
				return controls.find((candidate) => name === null || candidate.textContent.trim() === name) ?? null;
			},
			found,
			selector,
			named ?? null,
		);
		return control === null ? null : browser.$(control).getElement();
	}

	async togglesShownAt(place: Place): Promise<string[]> {
		const found = await this.onScreenAt(place);
		// In one step, so a redraw cannot be caught half way.
		return browser.execute((position) => {
			const header = (window as unknown as PageMemory).basesFound?.[position]?.viewHeaderEl.parentElement;
			return Array.from(header?.querySelectorAll('button.quick-filters-toggle') ?? []).map((toggle) => toggle.textContent.trim());
		}, found);
	}

	async notesShownAt(place: Place): Promise<{ view: string; notes: string[] }> {
		return this.notesShownBy(place, await this.onScreenAt(place));
	}

	async notesShownInEachAt(place: Place): Promise<{ view: string; notes: string[] }[]> {
		const shown: { view: string; notes: string[] }[] = [];
		await inSequence(await this.everyOnScreenAt(place), async found => {
			shown.push(await this.notesShownBy(place, found));
		});
		return shown;
	}

	async quickFilterShownAsOnInEachAt(place: Place, caption: string): Promise<boolean[]> {
		// In one step, so a redraw cannot be caught half way. A toggle drawn as on says so to assistive technology.
		const pressed = await browser.execute(
			(positions, wanted) =>
				positions.map((position) => {
					const header = (window as unknown as PageMemory).basesFound?.[position]?.viewHeaderEl.parentElement;
					const toggle = Array.from(header?.querySelectorAll('button.quick-filters-toggle') ?? []).find((candidate) => candidate.textContent.trim() === wanted);
					return toggle ? toggle.getAttribute('aria-pressed') === 'true' : null;
				}),
			await this.everyOnScreenAt(place),
			caption,
		);
		if (pressed.includes(null)) {
			throw new Error(`Not every base on screen at ${describePlace(place)} shows a toggle for the quick filter "${caption}".`);
		}
		return pressed.map((one) => one === true);
	}

	/** The notes the base whose controller is at a position in the page's memory shows, read as `notesShownAt` reads them. */
	private async notesShownBy(place: Place, found: number): Promise<{ view: string; notes: string[] }> {
		// Read what is on screen, in one step so a redraw cannot be caught half way: each type of view draws its files as `FILES_DRAWN` says.
		const shown = await browser.execute((position, drawn) => {
			const controller = (window as unknown as PageMemory).basesFound?.[position];
			const viewEl = controller?.viewContainerEl;
			if (!viewEl) {
				return null;
			}
			// A base draws only the rows that are in sight. In a note, the note scrolls: what a user does to see
			// every note of the base is to bring it wholly into sight, and Bases then draws what came into it.
			const scroller = viewEl.closest('.markdown-preview-view, .cm-scroller');
			if (scroller) {
				const sight = scroller.getBoundingClientRect();
				const { top, bottom } = viewEl.getBoundingClientRect();
				// Within a pixel: a base can lie at a fraction of a pixel while the note scrolls by whole ones, so
				// no scroll brings it exactly in line (seen on Linux: its bottom at 800.1, the note's at 800).
				const slack = 1;
				if (top < sight.top - slack || bottom > sight.bottom + slack) {
					viewEl.scrollIntoView({ block: 'nearest' });
					// Where it was, so that a base that never comes wholly into sight says why.
					const at = (n: number) => Math.round(n * 10) / 10;
					return {
						outOfSight: `its top at ${at(top)} and bottom at ${at(bottom)}, the note showing ${at(sight.top)} to ${at(sight.bottom)}, `
							+ `scrolled to ${at(scroller.scrollTop)} of ${scroller.scrollHeight} with ${scroller.clientHeight} in sight`,
					};
				}
			}
			const type = viewEl.dataset.viewType ?? '';
			const how = drawn[type];
			if (!how) {
				return { unread: type };
			}
			return {
				view: viewEl.dataset.viewName ?? '',
				files: Array.from(viewEl.querySelectorAll<HTMLElement>(how.entry)).map((entry) => {
					const nameEl = how.name === null ? entry : entry.querySelector<HTMLElement>(how.name);
					const name = (how.as === 'link' ? nameEl?.dataset.href : nameEl?.textContent?.trim()) ?? '';
					return how.as === 'shown name' && name !== '' && !name.includes('.') ? `${name}.md` : name;
				}),
			};
		}, found, FILES_DRAWN);
		if (shown === null) {
			throw new Error(`${describePlace(place)} is no longer there.`);
		}
		if ('outOfSight' in shown) {
			throw new Error(`${describePlace(place)} was not wholly in sight (${shown.outOfSight}); it is scrolled into sight now.`);
		}
		if ('unread' in shown) {
			throw new Error(`${describePlace(place)} shows a view of the type "${shown.unread}", whose notes the driver cannot read.`);
		}
		return { view: shown.view, notes: noteNames(shown.files) };
	}

	/** Clicks the toggle a view of a base shows for a quick filter. */
	private async clickToggle(base: string, view: string, caption: string): Promise<void> {
		await this.showView(base, view);
		await click(toggleOf(caption), `The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
	}

	async placeForQuickFiltersKeptIn(base: string, view: string): Promise<boolean> {
		await this.showView(base, view);
		return browser.$(LIST_CONTROL).isDisplayed();
	}

	async quickFiltersOfferedIn(base: string, view: string): Promise<string[]> {
		await this.openQuickFilterList(base, view);
		try {
			return await this.quickFiltersInList();
		} finally {
			await this.dismissQuickFilterList();
		}
	}

	async openQuickFilterList(base: string, view: string): Promise<void> {
		await this.showView(base, view);
		await click(LIST_CONTROL, `The view "${view}" of the base "${base}" shows no control that opens its list of quick filters.`);
		await quickFilterListOpened(`the view "${view}" of the base "${base}"`);
	}

	private async reachQuickFilterSearch(base: string, view: string): Promise<void> {
		await this.showView(base, view);
		if (!(await this.goBackThroughToolbarByKeyboard(base, () => keyboardIsOn(LIST_CONTROL)))) {
			throw new Error(`Quick filter search in the view "${view}" of the base "${base}" was not reached with the keyboard.`);
		}
	}

	async openQuickFilterListByKeyboard(base: string, view: string): Promise<void> {
		await this.reachQuickFilterSearch(base, view);
		await browser.keys(ENTER_KEY);
		await quickFilterListOpened(`the view "${view}" of the base "${base}"`);
	}

	async searchFromToolbar(base: string, view: string, words: string): Promise<void> {
		await this.reachQuickFilterSearch(base, view);
		await typeKeys(words);
		await quickFilterListOpened(`the view "${view}" of the base "${base}" after typing "${words}"`);
	}

	async searchScopes(): Promise<string[]> {
		return browser.execute((list) => Array.from(document.querySelectorAll<HTMLElement>(`${list} .quick-filters-scopes button`))
			.filter((button) => button.isShown()).map((button) => button.innerText.trim()), QUICK_FILTER_LIST);
	}

	async searchEntireBase(): Promise<void> {
		await click('//div[contains(@class,"quick-filters-scopes")]//button[normalize-space()="Entire base"]', 'Search does not offer the entire base.');
	}

	async offersToAdd(caption: string): Promise<boolean> {
		return browser.execute((xpath) => {
			const row = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			const origin = row?.querySelector<HTMLElement>('.quick-filters-origin');
			const add = row?.querySelector<HTMLButtonElement>('.quick-filters-add');
			return origin?.isShown() === true && origin.innerText.trim() === 'Base' && add?.isShown() === true && !add.disabled;
		}, rowOfQuickFilter(caption));
	}

	async showsAdded(caption: string): Promise<boolean> {
		return browser.execute((xpath) => {
			const row = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			const add = row?.querySelector<HTMLButtonElement>('.quick-filters-add');
			return add?.isShown() === true && add.disabled && add.innerText.trim() === 'Added';
		}, rowOfQuickFilter(caption));
	}

	async cardPinned(caption: string): Promise<boolean | null> {
		return browser.execute((xpath) => {
			const row = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			const pin = row?.querySelector<HTMLElement>('.quick-filters-pin');
			return pin?.isShown() ? pin.getAttribute('aria-pressed') === 'true' : null;
		}, rowOfQuickFilter(caption));
	}

	async addFromCard(caption: string): Promise<void> {
		await this.pressOnCard(caption, 'quick-filters-add');
	}

	async addFromCardsTogether(first: string, second: string): Promise<void> {
		// One browser turn puts the second tap before the first save can finish.
		await browser.execute((paths) => {
			for (const path of paths) {
				const row = document.evaluate(path, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
				const add = row?.querySelector<HTMLButtonElement>('.quick-filters-add');
				if (!add?.isShown() || add.disabled) throw new Error('Expected both cards to offer Add.');
				add.click();
			}
		}, [first, second].map(rowOfQuickFilter));
	}

	async pinFromCard(caption: string): Promise<void> {
		await this.pressOnCard(caption, 'quick-filters-pin');
	}

	async inspectCard(caption: string): Promise<void> {
		await this.pressOnCard(caption, 'suggestion-title');
	}

	async cardSummary(caption: string): Promise<string | null> {
		return browser.execute((xpath) => {
			const row = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			const summary = row?.querySelector<HTMLElement>('.quick-filters-summary');
			return summary?.isShown() ? summary.innerText.trim() : null;
		}, rowOfQuickFilter(caption));
	}

	async inspectedAvailability(): Promise<string | null> {
		return browser.execute((selector) => document.querySelector<HTMLElement>(selector)?.innerText.trim() ?? null,
			`${QUICK_FILTER_LIST} .quick-filters-where`);
	}

	async inspectorActions(): Promise<string[]> {
		return browser.execute((selector) => Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
			.filter((button) => button.isShown() && !button.disabled).map((button) => button.innerText.trim()), `${QUICK_FILTER_LIST} .quick-filters-query button`);
	}

	async takeInspectorAction(action: 'Edit' | 'Duplicate'): Promise<void> {
		const button = `${QUICK_FILTER_LIST} .quick-filters-query button.quick-filters-inspect-${action.toLowerCase()}`;
		await click(button, `The inspector does not offer ${action}.`, (await this.runsAsOnAPhone()) ? tap : undefined);
		await browser.waitUntil(async () => !(await this.quickFilterListOpen()) && (await atRest(PREVIEW)), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `${action} did not open a draft from the inspector.`,
		});
	}

	async inspectedQuery(): Promise<string | null> {
		return browser.execute((selector) => {
			const query = document.querySelector<HTMLElement>(selector);
			return query?.isShown() ? query.innerText : null;
		}, `${QUICK_FILTER_LIST} .quick-filters-query code`);
	}

	async searchQuickFilterList(words: string): Promise<void> {
		if (!(await keyboardIsOn(QUICK_FILTER_LIST_SEARCH))) {
			throw new Error('No list of quick filters is open with the keyboard in its search.');
		}
		await typeKeys(words);
	}

	async chooseFromQuickFilterList(caption: string): Promise<void> {
		await this.pressOnCard(caption, 'quick-filters-row-state');
	}

	private async pressOnCard(caption: string, control: string): Promise<void> {
		const row = rowOfQuickFilter(caption);
		const problem = `Cannot reach ${control} on the card for "${caption}".`;
		// The rows move when the list does, and when a search leaves fewer of them.
		await browser.waitUntil(() => atRest(row), { timeout: CONTROL_TIMEOUT_MS, timeoutMsg: problem });
		await click(`${row}//*[contains(@class,"${control}")]`, problem, (await this.runsAsOnAPhone()) ? tap : undefined);
	}

	async chooseFromQuickFilterListByKeyboard(caption: string): Promise<void> {
		await quickFilterPickedOutByKeyboard(caption);
		await browser.keys(ENTER_KEY);
	}

	async pressChoosingKeyInQuickFilterList(): Promise<void> {
		if (!(await keyboardIsOn(QUICK_FILTER_LIST_SEARCH))) {
			throw new Error('No list of quick filters is open with the keyboard in its search.');
		}
		await browser.keys(ENTER_KEY);
	}

	async whatQuickFilterListSaysInsteadOfQuickFilters(): Promise<string | null> {
		// Obsidian puts the words of a list with nothing in it where its rows would be.
		const said = await browser.execute((selector) => {
			const list = document.querySelector(selector);
			return list && { words: list.querySelector<HTMLElement>('.prompt-results .suggestion-empty')?.innerText.trim() ?? null };
		}, QUICK_FILTER_LIST);
		if (said === null) {
			throw new Error('No list of quick filters is open.');
		}
		return said.words;
	}

	async quickFiltersInList(): Promise<string[]> {
		// In one step, so a list that is drawn again cannot be caught half way.
		const captions = await browser.execute((selector) => {
			const list = document.querySelector(selector);
			return list && Array.from(list.querySelectorAll('.suggestion-item .suggestion-title')).map((caption) => caption.textContent.trim());
		}, QUICK_FILTER_LIST);
		if (captions === null) {
			throw new Error('No list of quick filters is open.');
		}
		return captions;
	}

	async quickFilterListedAs(caption: string): Promise<ToggleDrawing> {
		// What a row says beside its caption, in words: they are what a user reads, and what is read out.
		const said = await browser.execute((xpath) => {
			const row = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			return row && (row.querySelector<HTMLElement>('.quick-filters-row-state')?.innerText.trim() ?? '');
		}, rowOfQuickFilter(caption));
		if (said === null) {
			throw new Error(`No list of quick filters is open that holds the quick filter "${caption}".`);
		}
		const drawings: Record<string, ToggleDrawing | undefined> = {
			on: { on: true, applying: false, disabled: false },
			off: { on: false, applying: false, disabled: false },
			applying: { on: false, applying: true, disabled: false },
			unavailable: { on: false, applying: false, disabled: true },
		};
		const drawing = drawings[said.toLowerCase()];
		if (!drawing) {
			throw new Error(`The list of quick filters says "${said}" of the quick filter "${caption}", which is not a state the driver knows.`);
		}
		return drawing;
	}

	async whyListedAsInvalid(caption: string): Promise<string | null> {
		// What a row says beside its caption, and under it, in words: what a user reads, and what is read out.
		const said = await browser.execute((xpath) => {
			const row = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			return (
				row && {
					state: row.querySelector<HTMLElement>('.quick-filters-row-state')?.innerText.trim() ?? '',
					why: row.querySelector<HTMLElement>('.suggestion-content .suggestion-note')?.innerText.trim() ?? '',
				}
			);
		}, rowOfQuickFilter(caption));
		if (said === null) {
			throw new Error(`No list of quick filters is open that holds the quick filter "${caption}".`);
		}
		return said.state.toLowerCase() === 'invalid' ? said.why : null;
	}

	async dismissQuickFilterActions(): Promise<void> {
		const anyOpen = () => browser.execute(() => document.querySelector('body > .menu, body > .modal-container') !== null);
		await browser.waitUntil(
			async () => {
				if (!(await anyOpen())) {
					return true;
				}
				await browser.keys('Escape');
				return false;
			},
			{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: 'A menu or something that asks stayed open over the window after the key that dismisses it.' },
		);
	}

	async dismissQuickFilterList(): Promise<void> {
		if (!(await this.quickFilterListOpen())) {
			return;
		}
		await browser.keys('Escape');
		await browser.waitUntil(async () => !(await this.quickFilterListOpen()), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: 'The list of quick filters stayed open after the key that dismisses a list.',
		});
	}

	async quickFilterListOpen(): Promise<boolean> {
		return browser.execute((selector) => document.querySelector(selector) !== null, QUICK_FILTER_LIST);
	}

	async keyboardShownOnQuickFilterListControl(base: string, view: string): Promise<boolean> {
		await this.showView(base, view);
		await takeWindowAsInFront();
		return browser.execute((selector) => {
			const control = document.querySelector(selector);
			return control !== null && control === document.activeElement && control.matches(':focus-visible');
		}, LIST_CONTROL);
	}

	async quickFilterListControlIn(base: string, view: string): Promise<{ number: number | null; name: string; inSight: boolean }> {
		await this.showView(base, view);
		const control = await browser.execute((selector) => {
			const field = document.querySelector<HTMLInputElement>(selector);
			if (field === null) {
				return null;
			}
			const count = field.parentElement?.querySelector<HTMLElement>('span.quick-filters-list-count');
			const drawn = count?.isShown() && count.getBoundingClientRect().width > 0 ? count.innerText.trim() : '';
			const { left, right, top, bottom, width, height } = field.getBoundingClientRect();
			const within = width > 0 && height > 0 && left >= 0 && top >= 0 && right <= window.innerWidth && bottom <= window.innerHeight;
			// What a press in the middle of the control would land on.
			const pressed = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
			return { drawn, name: field.getAttribute('aria-label') ?? '', inSight: within && pressed === field };
		}, LIST_CONTROL);
		if (control === null) {
			throw new Error(`The view "${view}" of the base "${base}" shows no control that opens its list of quick filters.`);
		}
		if (control.drawn !== '' && !/^\d+$/.test(control.drawn)) {
			throw new Error(`The control of the list of quick filters of the view "${view}" of the base "${base}" shows "${control.drawn}", which is not a number.`);
		}
		return { number: control.drawn === '' ? null : Number(control.drawn), name: control.name, inSight: control.inSight };
	}

	async quickFilterToggleInSight(base: string, view: string, caption: string): Promise<boolean> {
		await this.showView(base, view);
		return browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			if (toggle === null) {
				return false;
			}
			const { left, right, top, bottom, width, height } = toggle.getBoundingClientRect();
			const within = width > 0 && height > 0 && left >= 0 && top >= 0 && right <= window.innerWidth && bottom <= window.innerHeight;
			// What a press in the middle of the toggle would land on.
			const pressed = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
			return within && pressed !== null && toggle.contains(pressed);
		}, toggleOf(caption));
	}

	async togglesShownIn(base: string, view: string): Promise<string[]> {
		await this.showView(base, view);
		// In one step, so a redraw cannot be caught half way.
		return browser.execute(
			(selector) => Array.from(document.querySelectorAll(selector)).map((toggle) => toggle.textContent.trim()),
			`${ACTIVE_TAB} button.quick-filters-toggle`,
		);
	}

	async quickFilterShownAsOn(base: string, view: string, caption: string): Promise<boolean> {
		await this.showView(base, view);
		// A toggle that is drawn as on says so to assistive technology too; its colour follows from that.
		const toggle = browser.$(toggleOf(caption));
		if (!(await toggle.isExisting())) {
			throw new Error(`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
		}
		return (await toggle.getAttribute('aria-pressed')) === 'true';
	}

	async focusRingShownOnToggle(base: string, view: string, caption: string): Promise<boolean> {
		await this.showView(base, view);
		await takeWindowAsInFront();
		return browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			if (toggle === null || toggle !== document.activeElement || !toggle.matches(':focus-visible')) {
				return false;
			}
			// Obsidian draws the focus ring of a button as a shadow around it: not inset, not moved, not
			// blurred, and some pixels wide. The drawn style lists the shadows of the toggle, a colour first.
			return /\) 0px 0px 0px [1-9][\d.]*px\s*(?:,|$)/.test(getComputedStyle(toggle).boxShadow);
		}, toggleOf(caption));
	}

	async quickFilterToggleLook(base: string, view: string, caption: string): Promise<ToggleLook> {
		await this.showView(base, view);
		// Read from the drawn style. A colour counts as painted when it is not wholly transparent.
		const look = await browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as HTMLElement | null;
			if (toggle === null) {
				return null;
			}
			const painted = (colour: string): boolean => {
				const parts = colour.match(/[\d.]+/g)?.map(Number) ?? [];
				return parts.length >= 3 && (parts.length < 4 || (parts[3] ?? 0) > 0);
			};
			const style = getComputedStyle(toggle);
			const { height } = toggle.getBoundingClientRect();
			const radius = style.borderTopLeftRadius.endsWith('%')
				? (Number.parseFloat(style.borderTopLeftRadius) / 100) * height
				: Number.parseFloat(style.borderTopLeftRadius);
			return {
				pill: radius >= height / 2 - 0.5,
				signs: toggle.querySelectorAll('svg, .svg-icon').length,
				filled: painted(style.backgroundColor),
				// A line one pixel of the screen wide can be less than one pixel of the page on a scaled screen.
				outlined: Number.parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none' && painted(style.borderTopColor),
			};
		}, toggleOf(caption));
		if (look === null) {
			throw new Error(`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
		}
		return look;
	}

	async quickFilterShownAsDisabled(base: string, view: string, caption: string): Promise<boolean> {
		await this.showView(base, view);
		// A toggle that cannot be switched says so to assistive technology; Obsidian draws such a button faded.
		const toggle = browser.$(toggleOf(caption));
		if (!(await toggle.isExisting())) {
			throw new Error(`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
		}
		return (await toggle.getAttribute('aria-disabled')) === 'true';
	}

	async reachToggleByKeyboard(base: string, view: string, caption: string): Promise<boolean> {
		await this.showView(base, view);
		// A click on the words, which do nothing when clicked, leaves the keyboard starting from there:
		// right under the toolbar, so the toolbar is what Shift and Tab go back through, one stop a press.
		await click(`${ACTIVE_TAB} ${UNAVAILABLE_WORDS}`, `The view "${view}" of the base "${base}" does not say that quick filters are unavailable.`);
		// Only a press of a key may have brought the keyboard here.
		const presses = await pressUntil(() => keyboardIsOnToggle(caption), [SHIFT_KEY, TAB_KEY]);
		if (presses < MOST_KEY_PRESSES) return presses > 0;
		return keyboardIsOnToggle(caption);
	}

	async whatToggleSaysWhenKeyboardReachesIt(base: string, view: string, caption: string): Promise<string | null> {
		await this.showView(base, view);
		if (!(await this.goBackThroughToolbarByKeyboard(base, () => keyboardIsOnToggle(caption)))) {
			throw new Error(`The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" was not reached with the keyboard.`);
		}
		// What has the keyboard is read out with its description: the text of the elements it names, in order.
		return browser.execute(() => {
			const describedBy = (document.activeElement?.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
			const described = describedBy.map((id) => document.getElementById(id)?.innerText.trim() ?? '').filter((text) => text !== '');
			return described.length > 0 ? described.join(' ') : null;
		});
	}

	async switchQuickFilterByKeyboard(base: string, view: string, caption: string): Promise<void> {
		await this.showView(base, view);
		if (!(await this.goBackThroughToolbarByKeyboard(base, () => keyboardIsOnToggle(caption)))) {
			throw new Error(`The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" was not reached with the keyboard.`);
		}
		// The key that presses a button.
		await browser.keys(' ');
	}

	/**
	 * Goes through the toolbar of the base in front with the keyboard alone, one stop a press, until
	 * the keyboard is where it is wanted, and tells whether it got there.
	 *
	 * A base opens with the keyboard in its table, and the table of Bases 1.15.1 keeps the Tab key
	 * to itself: no press of it leaves the table. Obsidian's hotkey for searching the file in front
	 * opens the search row of the base, right under its toolbar, with the keyboard in it. From there
	 * Shift and Tab go back through the toolbar.
	 */
	private async goBackThroughToolbarByKeyboard(base: string, there: () => Promise<boolean>): Promise<boolean> {
		await takeWindowAsInFront();
		await browser.keys([CONTROL_KEY, 'f']);
		await browser.waitUntil(() => browser.execute((row) => document.activeElement?.closest(row) != null, `${ACTIVE_TAB} .bases-search-row`), {
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The search row of the base "${base}" did not open with the keyboard in it.`,
		});
		await pressUntil(there, [SHIFT_KEY, TAB_KEY]);
		return there();
	}

	async whatToggleSaysOfItself(base: string, view: string, caption: string): Promise<string | null> {
		await this.showView(base, view);
		// A description is given by naming the elements that hold it: their text, in the order named, is the description.
		return browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			const describedBy = (toggle?.getAttribute('aria-describedby') ?? '').split(/\s+/).filter((id) => id !== '');
			const described = describedBy.map((id) => document.getElementById(id)?.innerText.trim() ?? '').filter((text) => text !== '');
			return described.length > 0 ? described.join(' ') : null;
		}, toggleOf(caption));
	}

	async quickFilterDrawnIn(base: string, view: string, caption: string): Promise<ToggleDrawing> {
		await this.showView(base, view);
		// What a toggle says to assistive technology, read in one step; how it looks follows from that.
		const drawn = await browser.execute((xpath) => {
			const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue as Element | null;
			return (
				toggle && {
					on: toggle.getAttribute('aria-pressed') === 'true',
					applying: toggle.getAttribute('aria-busy') === 'true',
					disabled: toggle.getAttribute('aria-disabled') === 'true',
				}
			);
		}, toggleOf(caption));
		if (!drawn) {
			throw new Error(`The view "${view}" of the base "${base}" shows no toggle for the quick filter "${caption}".`);
		}
		return drawn;
	}

	async quickFilterDrawnBehind(base: string, caption: string): Promise<ToggleDrawing> {
		// In one step, and from the tab as it is: nothing is brought to the front.
		const drawn = await browser.executeObsidian(
			({ app, obsidian }, path, shownCaption) => {
				const behind = app.workspace
					.getLeavesOfType('bases')
					.filter((leaf) => leaf.view instanceof obsidian.FileView && leaf.view.file?.path === path && !leaf.view.containerEl.isShown());
				const [tab] = behind;
				if (behind.length !== 1 || !tab) {
					return { problem: `is open in ${behind.length} tabs that are behind another tab, not in one` };
				}
				const toggle = Array.from(tab.view.containerEl.querySelectorAll('button.quick-filters-toggle')).find(
					(button) => button.textContent.trim() === shownCaption,
				);
				if (!toggle) {
					return { problem: `holds no toggle for the quick filter "${shownCaption}" in its tab behind another tab` };
				}
				// What a toggle says to assistive technology; how it looks follows from that.
				return {
					on: toggle.getAttribute('aria-pressed') === 'true',
					applying: toggle.getAttribute('aria-busy') === 'true',
					disabled: toggle.getAttribute('aria-disabled') === 'true',
				};
			},
			basePath(base),
			caption,
		);
		if ('problem' in drawn) {
			throw new Error(`The base "${base}" ${drawn.problem}.`);
		}
		return drawn;
	}

	async quickFilterShownAsOnInEachPaneOf(base: string, view: string, caption: string): Promise<boolean[]> {
		const shownAsOn = await browser.executeObsidian(
			({ app, obsidian }, path, viewName, shownCaption) =>
				app.workspace
					.getLeavesOfType('bases')
					.filter((leaf) => leaf.view instanceof obsidian.FileView && leaf.view.file?.path === path)
					.map((leaf) => {
						const pane = leaf.view.containerEl;
						const showsView = Array.from(pane.querySelectorAll<HTMLElement>('.bases-view')).some(
							(el) => el.dataset.viewName === viewName,
						);
						const toggle = Array.from(pane.querySelectorAll('button.quick-filters-toggle')).find(
							(button) => button.textContent.trim() === shownCaption,
						);
						return showsView && toggle ? toggle.getAttribute('aria-pressed') === 'true' : null;
					}),
			basePath(base),
			view,
			caption,
		);
		return shownAsOn.map((on) => {
			if (on === null) {
				throw new Error(
					`The view "${view}" does not show a toggle for the quick filter "${caption}" in every pane the base "${base}" is open in.`,
				);
			}
			return on;
		});
	}

	async keepEveryNoteAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		await browser.execute((position) => {
			const controller = (window as unknown as PageMemory).basesFound?.[position];
			if (!controller) {
				return;
			}
			// What another plugin might do: put a step of its own in the place of the one that applies
			// the search, and have it work on every note of the view whatever it is given. The notes
			// are read from the results one by one, which no narrowing of what Bases takes out can change.
			const step = controller.applySearchQuery;
			controller.applySearchQuery = function (this: BasesController, _entries: BasesEntry[], order: unknown) {
				return step.call(this, Array.from(this.results, ([, entry]) => entry), order);
			};
		}, found);
	}

	async makeNarrowingImpossibleAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		const done = await browser.execute((position) => {
			const results = (window as unknown as PageMemory).basesFound?.[position]?.results;
			// With a step of quick filters already there, this would keep that step in place for good.
			if (!results || Object.hasOwn(results, 'values')) {
				return false;
			}
			// Quick filters narrow by putting a step of their own where Bases takes the notes out of its
			// results. The step Bases has there is not taken away, since Bases calls it itself: it is
			// fixed where it is, so that nothing can be put in its place. What fixes it can be taken
			// off again, by this driver; putting a step there, as quick filters do, cannot do that.
			const step: unknown = Reflect.get(results, 'values');
			Object.defineProperty(results, 'values', { value: step, writable: false, configurable: true });
			return true;
		}, found);
		if (!done) {
			throw new Error(`${describePlace(place)} is already set up for narrowing, or has no notes to narrow.`);
		}
	}

	async makeNarrowingPossibleAgainAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		const done = await browser.execute((position) => {
			const results = (window as unknown as PageMemory).basesFound?.[position]?.results;
			// Only what `makeNarrowingImpossibleAt` put there is taken off: a step fixed in its place.
			if (!results || Object.getOwnPropertyDescriptor(results, 'values')?.writable !== false) {
				return false;
			}
			return Reflect.deleteProperty(results, 'values');
		}, found);
		if (!done) {
			throw new Error(`Narrowing was not made impossible at ${describePlace(place)}.`);
		}
	}

	async takeEvaluatorAwayAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		const done = await browser.execute((position) => {
			const query = (window as unknown as PageMemory).basesFound?.[position]?.query;
			if (!query) {
				return false;
			}
			// Quick filters reach the parser that reads criteria, and the evaluator it makes, as the class
			// of the base Bases parsed. Bases does not reach it that way: a class of its own, with no
			// parser, given to this one base, hides the parser from quick filters alone.
			Object.defineProperty(query, 'constructor', { value: function WithoutParser() {}, configurable: true });
			return true;
		}, found);
		if (!done) {
			throw new Error(`${describePlace(place)} shows no base whose evaluator could be taken away.`);
		}
	}

	async makeEvaluatorFailAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		const done = await browser.execute((position) => {
			const query = (window as unknown as PageMemory).basesFound?.[position]?.query;
			if (!query) {
				return false;
			}
			// Where quick filters reach the parser, as with `takeEvaluatorAwayAt`, one that reads anything
			// and makes a filter that fails on every note. Bases goes on with its own.
			const failing = {
				hasError: () => false,
				test: () => {
					throw new Error('This evaluator fails on every note.');
				},
			};
			Object.defineProperty(query, 'constructor', { value: { parse: () => ({ filters: failing }) }, configurable: true });
			return true;
		}, found);
		if (!done) {
			throw new Error(`${describePlace(place)} shows no base whose evaluator could be made to fail.`);
		}
	}

	async leaveNarrowingWithoutEffectAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		await browser.execute((position) => {
			const controller = (window as unknown as PageMemory).basesFound?.[position];
			if (!controller) {
				return;
			}
			// What a later Obsidian might do: work out the notes to show without taking them out of the
			// results the way 1.15.1 does. The step quick filters put theirs in the place of stays where
			// it is, and takes another in its place as before; while the notes are worked out, only
			// the step the results had from the start is there. Bases has its notes worked out through
			// this one function of the controller, which waits a little, as the one of Bases does.
			let waiting: number | undefined;
			controller.requestNotifyView = () => {
				window.clearTimeout(waiting);
				waiting = window.setTimeout(() => {
					const { results } = controller;
					const put = Object.getOwnPropertyDescriptor(results, 'values');
					if (put) {
						Reflect.deleteProperty(results, 'values');
					}
					try {
						controller.notifyView();
					} finally {
						if (put) {
							Object.defineProperty(results, 'values', put);
						}
					}
				}, 50);
			};
		}, found);
	}

	async holdBackWorkingOutAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		await browser.execute((position) => {
			const memory = window as unknown as PageMemory;
			const controller = memory.basesFound?.[position];
			if (!controller || memory.basesHeldBack?.has(controller)) {
				return;
			}
			// Everything that wants the notes of a base worked out again asks through this one function of
			// its controller, which Bases itself has wait a little. Here it waits until it is let go.
			const held = { ask: controller.requestNotifyView, asked: false };
			memory.basesHeldBack ??= new WeakMap();
			memory.basesHeldBack.set(controller, held);
			controller.requestNotifyView = () => {
				held.asked = true;
			};
		}, found);
	}

	async workOutAgainAt(place: Place): Promise<void> {
		const found = await this.onScreenAt(place);
		const done = await browser.execute((position) => {
			const memory = window as unknown as PageMemory;
			const controller = memory.basesFound?.[position];
			const held = controller && memory.basesHeldBack?.get(controller);
			if (!controller || !held) {
				return false;
			}
			memory.basesHeldBack?.delete(controller);
			controller.requestNotifyView = held.ask;
			if (held.asked) {
				controller.requestNotifyView();
			}
			return true;
		}, found);
		if (!done) {
			throw new Error(`${describePlace(place)} was not held back from working out its notes.`);
		}
	}

	async leaveOutOnTopOfNarrowingAt(place: Place, note: string): Promise<void> {
		const found = await this.onScreenAt(place);
		const done = await browser.execute(
			(position, path) => {
				const controller = (window as unknown as PageMemory).basesFound?.[position];
				// "On top" needs something underneath: the step quick filters put on these results.
				if (!controller || !Object.hasOwn(controller.results, 'values')) {
					return false;
				}
				// What another plugin might do: put a step of its own where Bases takes the notes out of the
				// results, in front of the one that is there, call that one, and work on what it hands out.
				const { results } = controller;
				const under = Reflect.get(results, 'values') as () => IterableIterator<{ file: TFile }>;
				Reflect.set(results, 'values', () =>
					Array.from(under.call(results))
						.filter((entry) => entry.file.path !== path)
						.values(),
				);
				// And, having put it there, ask for the notes to be worked out again.
				controller.requestNotifyView();
				return true;
			},
			found,
			notePath(note),
		);
		if (!done) {
			throw new Error(`${describePlace(place)} is not narrowed, so nothing can be put on top of its narrowing.`);
		}
	}

	async leftOfQuickFiltersAt(place: Place): Promise<string[]> {
		const found = await this.onScreenAt(place);
		return browser.execute((position) => {
			const controller = (window as unknown as PageMemory).basesFound?.[position];
			if (!controller) {
				return ['a base that is no longer there'];
			}
			const left: string[] = [];
			// Bases 1.15.1 keeps both steps in its classes: an object that holds one itself was given it by something else.
			if (Object.hasOwn(controller.results, 'values')) {
				left.push('a step where the notes are taken out of the results');
			}
			if (controller.view && Object.hasOwn(controller.view, 'onDataUpdated')) {
				left.push('a step where the view draws its notes');
			}
			// Everything the plugin shows carries a class that starts with its id. The header and the view share one parent.
			for (const shown of Array.from(controller.viewHeaderEl.parentElement?.querySelectorAll('[class*="quick-filters-"]') ?? [])) {
				left.push(`something shown: ${shown.className}`);
			}
			return left;
		}, found);
	}

	async editingSaidIn(base: string, view: string): Promise<{ says: string; offers: string[] } | null> {
		await this.showView(base, view);
		// The words are on the line under the toolbar of the base, with their buttons after them. In one step, as for the toggles.
		return browser.execute((selector) => {
			const said = document.querySelector<HTMLElement>(selector);
			if (!said?.isShown()) {
				return null;
			}
			return {
				says: said.querySelector<HTMLElement>('.quick-filters-editing-words')?.innerText.trim() ?? '',
				offers: Array.from(said.querySelectorAll('button')).map((button) => button.innerText.trim()),
			};
		}, EDITING_BANNER);
	}

	async unavailabilitySaidIn(base: string, view: string): Promise<string | null> {
		await this.showView(base, view);
		// The words are on a line of their own under the toolbar of the base. In one step, as for the toggles.
		return browser.execute((selector) => {
			const said = document.querySelector<HTMLElement>(selector);
			return said?.isShown() ? said.innerText.trim() : null;
		}, `${ACTIVE_TAB} ${UNAVAILABLE_WORDS}`);
	}

	async openBase(base: string): Promise<void> {
		const path = basePath(base);
		const activePath = await browser.executeObsidian(({ app }) => app.workspace.getActiveFile()?.path);
		if (activePath !== path) {
			await obsidianPage.openFile(path);
		}
	}

	async openBaseBehind(base: string): Promise<void> {
		const opened = await browser.executeObsidian(async ({ app }, path) => {
			const file = app.vault.getFileByPath(path);
			if (!file) {
				return false;
			}
			// Obsidian's setting "Always focus new tabs", switched off for the length of this step. With it
			// off, a file a user opens in a new tab gets a tab behind the one in front, and is not gone to.
			const settings = app.vault as unknown as { getConfig(key: string): unknown; setConfig(key: string, value: unknown): void };
			const focusNewTabs = settings.getConfig('focusNewTab');
			settings.setConfig('focusNewTab', false);
			try {
				await app.workspace.getLeaf('tab').openFile(file, { active: false });
			} finally {
				settings.setConfig('focusNewTab', focusNewTabs);
			}
			return true;
		}, basePath(base));
		if (!opened) {
			throw new Error(`There is no base "${base}" to open.`);
		}
	}

	async openBaseBeside(base: string): Promise<void> {
		const opened = await browser.executeObsidian(async ({ app }, path) => {
			const file = app.vault.getFileByPath(path);
			if (!file) {
				return false;
			}
			// A split: what is on screen stays where it is, and the base gets a pane of its own next to it.
			const leaf = app.workspace.getLeaf('split');
			await leaf.openFile(file);
			app.workspace.setActiveLeaf(leaf, { focus: true });
			return true;
		}, basePath(base));
		if (!opened) {
			throw new Error(`There is no base "${base}" to open.`);
		}
	}

	async moveBase(base: string, newName: string): Promise<void> {
		const moved = await browser.executeObsidian(
			async ({ app }, from, to) => {
				const file = app.vault.getFileByPath(from);
				if (!file) {
					return false;
				}
				const folder = to.includes('/') ? to.slice(0, to.lastIndexOf('/')) : '';
				if (folder && !app.vault.getFolderByPath(folder)) {
					await app.vault.createFolder(folder);
				}
				// What Obsidian itself does when a file is renamed or moved in its file explorer.
				await app.fileManager.renameFile(file, to);
				return true;
			},
			basePath(base),
			basePath(newName),
		);
		if (!moved) {
			throw new Error(`There is no base "${base}" to rename or move.`);
		}
	}

	async deleteBase(base: string): Promise<void> {
		const deleted = await browser.executeObsidian(async ({ app }, path) => {
			const file = app.vault.getFileByPath(path);
			if (!file) {
				return false;
			}
			// What Obsidian itself does when a file is deleted in its file explorer. The vault of the
			// suite is set to keep deleted files in a folder of its own, not in the bin of the machine.
			await app.fileManager.trashFile(file);
			return true;
		}, basePath(base));
		if (!deleted) {
			throw new Error(`There is no base "${base}" to delete.`);
		}
	}

	async closeBase(base: string): Promise<void> {
		const closed = await browser.executeObsidian(({ app }, path) => {
			// A tab that was never shown has no view yet, but says which file it is for.
			const tabs = app.workspace.getLeavesOfType('bases').filter((leaf) => leaf.getViewState().state?.file === path);
			const views = tabs.map((tab) => tab.view as unknown as { file?: unknown });
			for (const tab of tabs) {
				// What the close button of a tab does.
				tab.detach();
			}
			(window as unknown as PageMemory).basesClosing = views;
			return tabs.length;
		}, basePath(base));
		if (closed === 0) {
			throw new Error(`The base "${base}" is not open in any tab to be closed.`);
		}
		// A tab that is closed writes what it holds of its base to the file a moment later, whether or not
		// anything was changed in it, and lets go of the file once it has. The close is over only then:
		// a step that writes the file sooner is written over by the tab.
		await browser.waitUntil(
			() => browser.execute(() => ((window as unknown as PageMemory).basesClosing ?? []).every((view) => !view.file)),
			{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: `The tab of the base "${base}" did not finish closing.` },
		);
	}

	/** Opens Bases' settings page of a view, through the Views button of the base. */
	private async openViewSettings(base: string, view: string): Promise<void> {
		const where = `the view "${view}" of the base "${base}"`;
		await this.openBase(base);
		await click(`${ACTIVE_TAB} .bases-toolbar-views-menu .text-icon-button`, `The list of views of the base "${base}" was not found.`);
		await click(
			`${rowOfView(view)}//div[contains(@class,"bases-toolbar-menu-item-icon")]`,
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
		await this.openBase(base);
		const viewEl = browser.$(`${ACTIVE_TAB} .bases-view[data-view-name=${JSON.stringify(view)}]`);
		await viewEl.waitForExist({
			timeout: CONTROL_TIMEOUT_MS,
			timeoutMsg: `The view "${view}" of the base "${base}" is not on screen.`,
		});
	}
}

/** A notice: a message Obsidian shows in a corner for a few seconds. */
const NOTICE = '.notice-container .notice';

/** The words with which a view says, under its toolbar, that quick filters are unavailable in it. */
const UNAVAILABLE_WORDS = '.quick-filters-unavailable';

/** The tab that is in front in the main area. */
const ACTIVE_TAB = '.workspace-leaf.mod-active';

/**
 * The field that opens the list of quick filters of a place, in the toolbar of the place
 * or in the row of its own the plugin puts right under the header of the place. Looked for in what holds both.
 */
const LIST_CONTROL_OF_PLACE = 'input.quick-filters-list-control';

/** The control that opens the list of quick filters of the base in front. */
const LIST_CONTROL = `${ACTIVE_TAB} ${LIST_CONTROL_OF_PLACE}`;

/** The list of quick filters, open over the window: one of Obsidian's own lists to choose from, which the plugin marks as its own. */
const QUICK_FILTER_LIST = '.prompt.quick-filters-list';

/** The box of the open list of quick filters that what is searched for is typed in. */
const QUICK_FILTER_LIST_SEARCH = `${QUICK_FILTER_LIST} .prompt-input`;

/** The view actions inside the open search. */
const ACTIONS_BUTTON = `${QUICK_FILTER_LIST} button.quick-filters-actions-button`;

/** The menu Obsidian has open over the window. */
const ACTIONS_MENU = 'body > .menu';
const PREVIEW = '.modal.quick-filters-preview';

/** What each action on one quick filter is called in the menu of the actions of its row. */
const QUICK_FILTER_ACTIONS: Record<QuickFilterAction, string> = {
	copyToView: 'Copy to view filter',
	edit: 'Edit',
	rename: 'Rename',
	delete: 'Delete',
	remove: 'Remove from this view',
	pin: 'Pin',
	unpin: 'Unpin',
};

/** Where the base in front says that a quick filter is being edited in its view, with the buttons that end the editing. */
const EDITING_BANNER = `${ACTIVE_TAB} .quick-filters-editing`;

/** What the action that saves the filter of a view is called in the actions of quick filters. */
const SAVE_FILTER_ACTION = 'Save filter as quick filter';

/** What the action that adds a quick filter to a view is called in the actions of quick filters. */
const ADD_TO_VIEW_ACTION = 'Add quick filter to this view';

/** What asks which of several things is meant, such as what of the filter of a view to save, open over the window: one of Obsidian's own lists to choose from, which the plugin marks as its own. */
const CHOOSER = '.prompt.quick-filters-chooser';

/** What the list that asks which of several things is meant offers right now, each thing as it is written there, in the order of the list. */
function offeredToChoose(): Promise<string[]> {
	return browser.execute(
		(rows) => Array.from(document.querySelectorAll<HTMLElement>(rows)).map((row) => row.innerText.trim()),
		`${CHOOSER} .suggestion-item`,
	);
}

/** Whether the caption of a quick filter is asked for: what asks is at rest, with the keyboard in the box the caption is typed in, as it opens. */
async function captionAsked(): Promise<boolean> {
	return (await keyboardIsOn(CAPTION_BOX)) && (await atRest(CAPTION_PROMPT));
}

/**
 * Once the action that saves the filter of a view was taken: where it is then asked what of the
 * filter to save, has `choose` choose the whole filter, or the condition written there as
 * `condition` when one is given, out of what is offered; fails when a condition is given and
 * that is not asked, or not offered. Returns once the caption is asked for, with the keyboard in
 * the box it is typed in.
 */
async function answerWhatToSave(where: string, condition: string | undefined, choose: (wanted: string, offered: string[]) => Promise<void>): Promise<void> {
	// A filter that can be saved in part has it asked first what of it to save, in a list that comes to rest like any other.
	await browser.waitUntil(async () => (await atRest(CHOOSER)) || (await captionAsked()), {
		timeout: CONTROL_TIMEOUT_MS,
		timeoutMsg: `Nothing asked what to save of the filter of ${where}, or for the caption to save it as.`,
	});
	if (await browser.$(CHOOSER).isExisting()) {
		const wanted = condition ?? WHOLE_FILTER;
		const offered = await offeredToChoose();
		if (!offered.includes(wanted)) {
			throw new Error(`Saving the filter of ${where} does not offer to save "${wanted}"; it offers ${quotedChoices(offered)}.`);
		}
		await choose(wanted, offered);
	} else if (condition !== undefined) {
		throw new Error(`Saving the filter of ${where} did not ask what of the filter to save.`);
	}
	await browser.waitUntil(captionAsked, {
		timeout: CONTROL_TIMEOUT_MS,
		timeoutMsg: `Nothing asked for the caption of the quick filter to save the filter of ${where} as.`,
	});
}

/** What the whole filter of a view is called where it is asked what of the filter to save. */
const WHOLE_FILTER = 'The whole filter';

/** What asks for the caption of a quick filter, open over the window: one of Obsidian's own dialogs, which the plugin marks as its own. */
const CAPTION_PROMPT = '.modal.quick-filters-caption-prompt';

/** What asks whether to go ahead with something, such as replacing a quick filter or deleting one, open over the window: a dialog of Obsidian's own, which the plugin marks as its own. */
const CONFIRMATION = '.modal.quick-filters-confirmation';

/** Where what asks for a caption says what is wrong with the caption in its box. */
const CAPTION_PROBLEM = '.quick-filters-prompt-problem';

/** The box of what asks for a caption that the caption is typed in. */
const CAPTION_BOX = `${CAPTION_PROMPT} input[type="text"]`;

/** An entry of the menu Obsidian has open over the window, by what it is called there. */
function menuItem(title: string): string {
	return `//div[contains(@class,"menu")]//div[contains(@class,"menu-item")][.//div[contains(@class,"menu-item-title")][normalize-space()="${title}"]]`;
}

/** Goes down the list of quick filters that is open, one press a step, until the list has the quick filter picked out. Fails when it does not get to it. */
async function quickFilterPickedOutByKeyboard(caption: string): Promise<void> {
	// The list has one of its quick filters picked out, the first to begin with; the arrow keys move that.
	const pickedOut = (): Promise<boolean> =>
		browser.execute(
			(selector, wanted) => document.querySelector(selector)?.textContent.trim() === wanted,
			`${QUICK_FILTER_LIST} .suggestion-item.is-selected .suggestion-title`,
			caption,
		);
	await pressUntil(pickedOut, DOWN_KEY);
	if (!(await pickedOut())) {
		throw new Error(`The quick filter "${caption}" was not reached with the keyboard in the list of quick filters.`);
	}
}

/** Clicks the control a selector names once it can be clicked, or fails with the given problem. */
async function click(selector: string, problem: string, press?: (control: WebdriverIO.Element) => Promise<unknown>): Promise<void> {
	await clickOnceClickable(async () => {
		const control = await browser.$(selector).getElement();
		return control.elementId ? control : null;
	}, problem, press);
}

/**
 * Clicks a control once it can be clicked, or fails with the given problem. The control is looked for
 * afresh at each try (`find` looks once: null when the control is not there, or a failure with why not):
 * a control drawn anew meanwhile, as the toggles of a view are each time the view is handed out, is
 * another element, and the one found before has gone from the page. Waits as long as a control of Bases
 * may take to appear. When the control is there to the end and cannot be clicked, the problem says why.
 * It is pressed with a click unless `press` says how else, such as with a tap.
 */
async function clickOnceClickable(
	find: () => Promise<WebdriverIO.Element | null>,
	problem: string,
	press: (control: WebdriverIO.Element) => Promise<unknown> = (control) => control.click(),
): Promise<void> {
	const seen: { problem: string; hindrance: string | null; unexpected: Error | null } = { problem, hindrance: null, unexpected: null };
	const clicked = await browser
		.waitUntil(
			async () => {
				let control: WebdriverIO.Element | null;
				try {
					control = await find();
					seen.problem = problem;
				} catch (error) {
					seen.problem = error instanceof Error ? error.message : String(error);
					seen.hindrance = null;
					return false;
				}
				if (control === null) {
					seen.hindrance = null;
					return false;
				}
				try {
					seen.hindrance = await browser.execute(whatKeepsFromClicking, control);
					if (seen.hindrance !== null) {
						return false;
					}
					await press(control);
					return true;
				} catch (error) {
					// Gone from the page or covered between the look and the click: looked for again. Anything else is not waited out.
					const there = await browser.execute((element) => element.isConnected, control).catch(() => false);
					if (there && !coveredAsClicked(error)) {
						seen.unexpected = error instanceof Error ? error : new Error(String(error));
						return true;
					}
					seen.hindrance = there ? 'something came over it as it was clicked' : 'it went from the page as it was clicked';
					return false;
				}
			},
			{ timeout: CONTROL_TIMEOUT_MS, interval: 100 },
		)
		.then(
			() => true,
			() => false,
		);
	if (seen.unexpected !== null) {
		throw seen.unexpected;
	}
	if (!clicked) {
		throw new Error(seen.hindrance === null ? seen.problem : `${seen.problem} (A control was found for it, but ${seen.hindrance}.)`);
	}
}

/** Presses an element with a finger, as on a touch screen: a touch put down on its middle and lifted again. */
async function tap(control: WebdriverIO.Element): Promise<void> {
	await browser.action('pointer', { parameters: { pointerType: 'touch' } }).move({ origin: control }).down().up().perform();
}

/**
 * Why a user could not click an element right now, in words; null when a click would reach it. Run in
 * the page. An element out of sight is scrolled into sight first, as a click scrolls to what it clicks.
 */
function whatKeepsFromClicking(element: HTMLElement): string | null {
	if (!element.isConnected) {
		return 'it went from the page';
	}
	if (element.getClientRects().length === 0) {
		return 'it is not drawn';
	}
	if ((element as HTMLButtonElement).disabled) {
		return 'it is disabled';
	}
	const middle = (): { x: number; y: number } => {
		const { left, top, width, height } = element.getBoundingClientRect();
		return { x: left + width / 2, y: top + height / 2 };
	};
	const reaches = ({ x, y }: { x: number; y: number }): Element | null => document.elementFromPoint(x, y);
	let hit = reaches(middle());
	if (hit === null || !(hit === element || element.contains(hit))) {
		// Out of the window, or out of sight in a row that scrolls: brought into sight first, as a user scrolls to it.
		element.scrollIntoView({ block: 'nearest', inline: 'nearest' });
		hit = reaches(middle());
	}
	if (hit !== null && (hit === element || element.contains(hit))) {
		return null;
	}
	const describe = (other: Element): string => other.tagName.toLowerCase() + Array.from(other.classList, name => '.' + name).join('');
	return hit === null ? 'its middle is outside the window' : `something else lies over it: ${describe(hit)}`;
}

/** Whether a click on an element that is on the page failed because something else lay over it, or came over it, as it was clicked. */
function coveredAsClicked(failure: unknown): boolean {
	const { name, message } = failure instanceof Error ? failure : { name: '', message: String(failure) };
	return /element click intercepted|not interactable/i.test(`${name} ${message}`);
}

/**
 * Chooses from the list Obsidian has just opened over the window, with the keyboard alone: waits
 * for an empty box to type in, types the words key by key, and presses Enter once the list offers,
 * first of all, the thing that goes by those words. Fails with the given problem otherwise.
 */
async function chooseByKeyboard(words: string, problem: string): Promise<void> {
	await browser.waitUntil(
		() =>
			browser.execute(() => {
				const box = document.activeElement;
				return box instanceof HTMLInputElement && box.matches('.prompt .prompt-input') && box.value === '';
			}),
		{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: 'Obsidian opened no list to choose from with the keyboard in it.' },
	);
	await typeKeys(words);
	// The list draws a name in pieces, without the colon and spaces between them, and may add a badge after it.
	await browser.waitUntil(
		() =>
			browser.execute((wanted) => {
				const lettersOf = (text: string): string => text.replace(/[^\p{L}\p{N}]/gu, '');
				const first = document.querySelector('.prompt .suggestion-item.is-selected')?.textContent ?? '';
				return lettersOf(first).startsWith(lettersOf(wanted));
			}, words),
		{ timeout: CONTROL_TIMEOUT_MS, timeoutMsg: problem },
	);
	await browser.keys(ENTER_KEY);
}

/**
 * Has the window of Obsidian take itself to be the one in front on the desktop, from here on,
 * whichever window the desktop has in front. The specifications run in several windows at once,
 * and a new one takes the front as it opens; a window that is not in front draws no ring around
 * what has the keyboard, though the keyboard is still there. A user looks at the window in front.
 */
async function takeWindowAsInFront(): Promise<void> {
	await browser.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
}

/** Each action observes the window left by the previous action. */
function inSequence<T>(items: Iterable<T>, step: (item: T) => Promise<void>): Promise<void> {
	return [...items].reduce((previous, item) => previous.then(() => step(item)), Promise.resolve());
}

function typeKeys(text: string): Promise<void> {
	return inSequence(text, key => browser.keys(key));
}

/** Check between key presses. The caller verifies focus once more after the last press. */
async function pressUntil(reached: () => Promise<boolean>, keys: string | string[], presses = 0): Promise<number> {
	if (presses >= MOST_KEY_PRESSES || await reached()) return presses;
	await browser.keys(keys);
	return pressUntil(reached, keys, presses + 1);
}

/** Whether the keyboard is on the one thing on screen a selector names: what a key pressed now would go to. */
function keyboardIsOn(selector: string): Promise<boolean> {
	return browser.execute((wanted) => document.activeElement !== null && document.activeElement === document.querySelector(wanted), selector);
}

/**
 * Waits until the list of quick filters of a view is open over the window, with the keyboard in its
 * search, and has come to rest there: at the size of a phone Obsidian slides a list up from the
 * bottom edge, and a click meant for one of its rows while it moves lands somewhere else. When it
 * does not, says whether a list is open at all, and what the keyboard is on.
 */
async function quickFilterListOpened(where: string): Promise<void> {
	const opened = await browser
		.waitUntil(async () => (await keyboardIsOn(QUICK_FILTER_LIST_SEARCH)) && (await atRest(QUICK_FILTER_LIST)), { timeout: CONTROL_TIMEOUT_MS })
		.then(
			() => true,
			() => false,
		);
	if (opened) {
		return;
	}
	const { open, keyboard } = await browser.execute((list) => {
		const on = document.activeElement;
		const classes = on instanceof HTMLElement ? Array.from(on.classList, (name) => `.${name}`).join('') : '';
		return { open: document.querySelector(list) !== null, keyboard: on instanceof HTMLElement ? `${on.tagName.toLowerCase()}${classes}` : 'nothing' };
	}, QUICK_FILTER_LIST);
	throw new Error(
		`The list of quick filters of ${where} did not open with the keyboard in its search: ${open ? 'a list is open' : 'no list is open'}, and the keyboard is on ${keyboard}.`,
	);
}

/**
 * Whether something on screen is in the window and stays where it is from one drawing of the window
 * to the next, over three drawings. What is not on screen is not at rest.
 */
async function atRest(selector: string): Promise<boolean> {
	const thing = browser.$(selector);
	if (!(await thing.isExisting())) {
		return false;
	}
	return browser.execute(async (element) => {
		const place = (): string => {
			const { left, top, width, height } = element.getBoundingClientRect();
			return [left, top, width, height].join(' ');
		};
		const drawnAgain = (): Promise<unknown> => new Promise((resolve) => requestAnimationFrame(resolve));
		const { top, bottom, left, right } = element.getBoundingClientRect();
		if (bottom <= 0 || top >= window.innerHeight || right <= 0 || left >= window.innerWidth) {
			return false;
		}
		const first = place();
		await drawnAgain();
		const second = place();
		await drawnAgain();
		return first === second && second === place();
	}, (await thing.getElement()) as unknown as HTMLElement);
}

/** Whether the keyboard is on the toggle of a quick filter in the base in front: what a key pressed now would go to. */
function keyboardIsOnToggle(caption: string): Promise<boolean> {
	return browser.execute((xpath) => {
		const toggle = document.evaluate(xpath, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE).singleNodeValue;
		return toggle !== null && toggle === document.activeElement;
	}, toggleOf(caption));
}

/** The first number an element on screen shows; the words around a number follow the language of Obsidian. */
async function numberShownIn(selector: string, problem: string): Promise<number> {
	const shown = browser.$(selector);
	if (!(await shown.isDisplayed())) {
		throw new Error(problem);
	}
	const text = await shown.getText();
	// A number from a thousand up is shown with a mark between its groups of digits, which follows the language too.
	const digits = /\d+(?:[^\d\p{L}]\d{3})*/u.exec(text);
	if (!digits) {
		throw new Error(`${problem} It shows "${text}".`);
	}
	return Number(digits[0].replace(/\D/g, ''));
}

/** The toggle of a quick filter: a button of the plugin, named by the caption, in the toolbar of the base in front. */
function toggleOf(caption: string): string {
	if (caption.includes('"')) {
		throw new Error(`The driver cannot look up a quick filter whose caption holds a double quote: ${caption}`);
	}
	return (
		'//div[contains(@class,"workspace-leaf") and contains(@class,"mod-active")]' +
		`//button[contains(@class,"quick-filters-toggle")][normalize-space()="${caption}"]`
	);
}

/** The row of a quick filter in the open list of quick filters. */
function rowOfQuickFilter(caption: string): string {
	if (caption.includes('"')) {
		throw new Error(`The driver cannot look up a quick filter whose caption holds a double quote: ${caption}`);
	}
	return (
		'//div[contains(@class,"prompt") and contains(@class,"quick-filters-list")]' +
		`//div[contains(@class,"suggestion-item")][.//div[contains(@class,"suggestion-title")][normalize-space()="${caption}"]]`
	);
}

/** The row of a property in the Properties menu of Bases that is open: the property and a box that says whether it is a column. */
function propertyInPropertiesMenu(property: string): string {
	if (property.includes('"')) {
		throw new Error(`The driver cannot look up a property whose name holds a double quote: ${property}`);
	}
	return (
		"//div[contains(concat(' ', normalize-space(@class), ' '), ' menu ') and contains(@class, 'bases-toolbar-properties-menu')]" +
		"//div[contains(concat(' ', normalize-space(@class), ' '), ' bases-toolbar-menu-item ')]" +
		`[.//div[contains(@class,"bases-toolbar-menu-item-name")][normalize-space()="${property}"]]`
	);
}

/** The row of a view in the open list of views of a base. */
function rowOfView(view: string): string {
	if (view.includes('"')) {
		throw new Error(`The driver cannot look up a view whose name holds a double quote: ${view}`);
	}
	return (
		'//div[contains(@class,"bases-toolbar-views-menu")]//div[contains(@class,"suggestion-item")]' +
		`[.//div[contains(@class,"bases-toolbar-menu-item-name")][normalize-space()="${view}"]]`
	);
}

/** The first line of a base written in a note, also inside a quote or a list item. */
const startsWrittenBase = (line: string): boolean => /^(?:`{3,}|~{3,})\s*base\s*$/.test(line.replace(/^[\s>]*(?:[-*+]\s+|\d+[.)]\s+)?/, ''));

/** Keep the code-unit order used by the drawing assertions, independent of locale. */
function compareNames(left: string, right: string): number {
	if (left === right) return 0;
	return left < right ? -1 : 1;
}

function quotedChoices(choices: string[]): string {
	return choices.map(choice => `"${choice}"`).join(', ');
}

/** A description of a place, to go inside a sentence. */
function lowerFirst(description: string): string {
	return description.charAt(0).toLowerCase() + description.slice(1);
}

/** A place in the words used for a problem. */
function describePlace(place: Place): string {
	if (!('note' in place)) {
		return `The tab of the base "${place.base}"`;
	}
	return 'base' in place
		? `The base "${place.base}" embedded in the note "${place.note}"`
		: `Base ${place.writtenBase} written in the note "${place.note}"`;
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

/** What the file of a base holds for a description. The table layout with no column choice shows one column, the file name. */
function baseFileOf(base: BaseDescription): BaseFile {
	return {
		...(base.quickFilters ? { quickFilters: base.quickFilters } : {}),
		...(base.formulas ? { formulas: base.formulas } : {}),
		...(base.filter ? { filters: { and: [base.filter] } } : {}),
		views: base.views.map(({ name, layout, filter, offers, countsNotes, groupedBy, limit }) => ({
			type: VIEW_TYPE[layout ?? 'table'],
			name,
			...(filter ? { filters: typeof filter === 'string' ? { and: [filter] } : filter } : {}),
			...(limit ? { limit } : {}),
			...(groupedBy ? { groupBy: { property: groupedBy, direction: 'ASC' as const } } : {}),
			// Every note has a name, so the number of names that are filled in is the number of notes.
			...(countsNotes ? { summaries: { 'file.name': 'Filled' } } : {}),
			...(offers ? { quickFilters: offers } : {}),
		})),
	};
}

/** A base lists files of every kind, itself included; only notes are reported, by name. */
function noteNames(files: string[]): string[] {
	return files.filter((file) => file.endsWith('.md')).map(nameOf);
}

/** The name of a note or base: its path without folder and extension. */
function nameOf(path: string): string {
	return path.slice(path.lastIndexOf('/') + 1, path.lastIndexOf('.'));
}

function notePath(name: string): string {
	return `${name}.md`;
}

function basePath(name: string): string {
	return `${name}.base`;
}
