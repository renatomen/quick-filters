import { FuzzySuggestModal, renderResults, setIcon, type App, type FuzzyMatch } from 'obsidian';
import type { ToggleHost } from '../bases/toolbar-host';
import type { QuickFilterDefinition } from '../definitions/model';
import type { Look } from './looks';

/** What the control of the list is called, to assistive technology and to whoever rests the pointer on it. */
const LIST_CONTROL_NAME = 'Quick filters';

/** What a row of the list says of its quick filter, beside the caption: read by whoever looks at it, and read out. */
const STATES: Record<Look, string> = { off: 'Off', applying: 'Applying', on: 'On', disabled: 'Unavailable' };

/**
 * Draws the control of the list of a view, in place of the one the host held: a button in the
 * toolbar of the view, which opens a list of the quick filters given, the ones the view offers,
 * pinned or not. The list is searched by caption. Each of its rows says how its quick filter is
 * drawn when the row is drawn, as `lookOf` tells it. A quick filter chosen from the list is
 * reported, unless it is drawn as disabled.
 *
 * When the control the host held had the keyboard, the one drawn has it afterwards.
 */
export function drawListControl(
	app: App,
	host: ToggleHost,
	quickFilters: QuickFilterDefinition[],
	lookOf: (quickFilter: QuickFilterDefinition) => Look,
	onChoose: (quickFilter: QuickFilterDefinition) => void,
): void {
	// The host may be in a window of its own, which has its own keyboard focus.
	const hadKeyboard = host.controls.contains(host.controls.doc.activeElement);
	host.controls.empty();
	const control = host.controls.createEl('button', {
		cls: ['clickable-icon', 'quick-filters-list-control'],
		// It opens something that takes the keyboard until it is dismissed.
		attr: { 'aria-label': LIST_CONTROL_NAME, 'aria-haspopup': 'dialog' },
	});
	setIcon(control, 'list-checks');
	control.addEventListener('click', () => {
		const list = new QuickFilterList(app, quickFilters, lookOf, onChoose);
		list.setCloseCallback(() => {
			if (openList === list) {
				openList = null;
			}
		});
		openList = list;
		list.open();
	});
	if (hadKeyboard) {
		control.focus();
	}
}

/** Closes the list of quick filters, when one is open. */
export function closeList(): void {
	openList?.close();
}

/** The list of quick filters that is open, when one is. Obsidian shows one list of its kind at a time. */
let openList: QuickFilterList | null = null;

/**
 * The list of the quick filters a view offers: one of Obsidian's own lists to choose from, with a
 * box to type in, which leaves the quick filters whose caption matches what is typed, whatever
 * its capitals.
 */
class QuickFilterList extends FuzzySuggestModal<QuickFilterDefinition> {
	constructor(
		app: App,
		private readonly quickFilters: QuickFilterDefinition[],
		private readonly lookOf: (quickFilter: QuickFilterDefinition) => Look,
		private readonly onChoose: (quickFilter: QuickFilterDefinition) => void,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-list');
		this.setPlaceholder('Search quick filters');
	}

	override getItems(): QuickFilterDefinition[] {
		return this.quickFilters;
	}

	override getItemText(quickFilter: QuickFilterDefinition): string {
		return quickFilter.caption;
	}

	/**
	 * Draws the row of a quick filter the way Obsidian draws a row that holds more than a name: the
	 * caption, with the letters that match what is typed marked, and beside it, in words, how the
	 * quick filter stands: on, off, applying, or unavailable. Words, so that it is not told by colour alone.
	 */
	override renderSuggestion({ item, match }: FuzzyMatch<QuickFilterDefinition>, row: HTMLElement): void {
		const look = this.lookOf(item);
		row.addClass('mod-complex', 'quick-filters-row', `quick-filters-row-${look}`);
		renderResults(row.createDiv('suggestion-content').createDiv('suggestion-title'), item.caption, match);
		row.createDiv('suggestion-aux').createSpan({ cls: 'quick-filters-row-state', text: STATES[look] });
	}

	override onChooseItem(quickFilter: QuickFilterDefinition): void {
		if (this.lookOf(quickFilter) !== 'disabled') {
			this.onChoose(quickFilter);
		}
	}
}
