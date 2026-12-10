import { FuzzySuggestModal, setIcon, type App } from 'obsidian';
import type { ToggleHost } from '../bases/toolbar-host';
import type { QuickFilterDefinition } from '../definitions/model';

/** What the control of the list is called, to assistive technology and to whoever rests the pointer on it. */
const LIST_CONTROL_NAME = 'Quick filters';

/**
 * Draws the control of the list of a view, in place of the one the host held: a button in the
 * toolbar of the view, which opens a list of the quick filters given, the ones the view offers,
 * pinned or not. The list is searched by caption, and a quick filter chosen from it is reported.
 *
 * When the control the host held had the keyboard, the one drawn has it afterwards.
 */
export function drawListControl(
	app: App,
	host: ToggleHost,
	quickFilters: QuickFilterDefinition[],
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
		const list = new QuickFilterList(app, quickFilters, onChoose);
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

	override onChooseItem(quickFilter: QuickFilterDefinition): void {
		this.onChoose(quickFilter);
	}
}
