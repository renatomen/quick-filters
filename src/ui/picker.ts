import { FuzzySuggestModal, renderResults, setIcon, type App, type FuzzyMatch } from 'obsidian';
import type { ToggleHost } from '../bases/toolbar-host';
import type { QuickFilterDefinition } from '../definitions/model';
import { canSwitch, type Look } from './looks';
import { showActions, type ViewAction } from './menu';

/** What the control of the list is called, to assistive technology and to whoever rests the pointer on it. */
const LIST_CONTROL_NAME = 'Quick filters';

const LIST_CONTROL_CLASS = 'quick-filters-list-control';

/** What the list says where its rows would be, when what is typed matches no quick filter of the view. */
const NO_MATCH = 'No quick filters match';

/** What a row of the list says of its quick filter, beside the caption: read by whoever looks at it, and read out. */
const STATES: Record<Look, string> = { off: 'Off', applying: 'Applying', on: 'On', disabled: 'Unavailable', invalid: 'Invalid' };

/** What a list of quick filters is the list of. */
export interface ListOf {
	/** The view the list is opened from: the same each time the view is drawn. */
	view: object;
	/**
	 * What the view offers, as the list shows it, as data: the same for two drawings of the view
	 * exactly when they offer the same quick filters, alike in all the list shows of them. Asked when
	 * the view is drawn anew while its list is open.
	 */
	offer(): string;
}

interface ListCallbacks {
	lookOf: (quickFilter: QuickFilterDefinition) => Look;
	onChoose: (quickFilter: QuickFilterDefinition) => void;
	actionsOf: (quickFilter: QuickFilterDefinition) => ViewAction[];
}

/** The control of the list of a view, as it is told that its quick filters are drawn another way. */
export interface ListControl {
	/**
	 * Has the control show how many quick filters are drawn as on now, and the list, when it is open,
	 * say of each quick filter in it how it is drawn now.
	 */
	show(): void;
}

/**
 * Draws the control of the list of a view, in place of the one the host held and in front of
 * whatever else the host holds: a button in the toolbar of the view, which opens a list of the quick filters given, the ones the view offers,
 * pinned or not. The list is searched by caption. Each of its rows says how its quick filter is
 * drawn, as `lookOf` tells it, and the row of one drawn as invalid says why under its caption, as
 * `whyInvalid` holds it by caption. A quick filter chosen from the list is reported, unless it is
 * drawn as one that cannot be switched, and the list stays open: several can be chosen in one opening.
 *
 * Each row has a button of its own, called "Actions for" and the caption, which shows what
 * `actionsOf` gives for the quick filter in a menu. Pressing it chooses nothing, and the list
 * stays open until one of the actions is taken: then it closes, and the action is taken.
 *
 * The control shows how many of the quick filters are drawn as on, as a number beside its icon and
 * in what it is called, so that it stays in sight how many are narrowing the view when not every
 * toggle is. It counts the ones seen to narrow the view and no other, and shows no number for none.
 *
 * When the control the host held had the keyboard, the one drawn has it afterwards.
 *
 * A list that is open stays open when the view it is the list of is drawn anew offering what it
 * offered, as `of` tells: what is typed in it, its rows and a menu open in one of them stay as they
 * are, and it goes on with what is given here. When the view offers anything else, the list closes.
 * The list of another view is left as it is.
 */
export function drawListControl(
	app: App,
	host: ToggleHost,
	quickFilters: QuickFilterDefinition[],
	{ lookOf, onChoose, actionsOf }: ListCallbacks,
	whyInvalid: ReadonlyMap<string, string>,
	of: ListOf,
): ListControl {
	const held = host.controls.querySelector<HTMLElement>(`.${LIST_CONTROL_CLASS}`);
	// The host may be in a window of its own, which has its own keyboard focus.
	const hadKeyboard = !!held && held === host.controls.doc.activeElement;
	held?.remove();
	const control = createEl('button', {
		cls: ['clickable-icon', LIST_CONTROL_CLASS],
		// It opens something that takes the keyboard until it is dismissed.
		attr: { 'aria-label': LIST_CONTROL_NAME, 'aria-haspopup': 'dialog' },
	});
	// The first of the controls of a view, whatever else is drawn there.
	host.controls.prepend(control);
	setIcon(control, 'list-checks');
	// The number is said in the name of the control; drawn, it is for the eye.
	const count = control.createSpan({ cls: 'quick-filters-list-count', attr: { 'aria-hidden': 'true' } });
	const showCount = (): void => {
		const on = quickFilters.filter((quickFilter) => lookOf(quickFilter) === 'on').length;
		count.setText(on > 0 ? String(on) : '');
		control.setAttribute('aria-label', on > 0 ? `${LIST_CONTROL_NAME}: ${on} on` : LIST_CONTROL_NAME);
	};
	// The list this control opened, or took over from the control of the view drawn before, while it is open.
	let mine: QuickFilterList | null = null;
	const own = (list: QuickFilterList): void => {
		list.setCloseCallback(() => {
			if (openList?.list === list) {
				openList = null;
			}
			mine = null;
		});
		openList = { list, of };
		mine = list;
	};
	if (openList?.of.view === of.view) {
		if (openList.of.offer() === of.offer()) {
			openList.list.offerAnew(quickFilters, lookOf, onChoose, actionsOf, whyInvalid);
			own(openList.list);
		} else {
			closeList();
		}
	}
	control.addEventListener('click', () => {
		const list = new QuickFilterList(app, quickFilters, lookOf, onChoose, actionsOf, whyInvalid);
		own(list);
		list.open();
	});
	if (hadKeyboard) {
		control.focus();
	}
	return {
		show() {
			showCount();
			mine?.showLooks();
		},
	};
}

/** Closes the list of quick filters, when one is open. */
export function closeList(): void {
	openList?.list.close();
}

/** Closes the list of quick filters of a view, when it is open. */
export function closeListOf(view: object): void {
	if (openList?.of.view === view) {
		closeList();
	}
}

/** The list of quick filters that is open, and what it is the list of, when one is. Obsidian shows one list of its kind at a time. */
let openList: { list: QuickFilterList; of: ListOf } | null = null;

/**
 * The list of the quick filters a view offers: one of Obsidian's own lists to choose from, with a
 * box to type in, which leaves the quick filters whose caption matches what is typed, whatever
 * its capitals.
 */
class QuickFilterList extends FuzzySuggestModal<QuickFilterDefinition> {
	/** The row each quick filter was last drawn in. A search draws the rows anew. */
	private readonly rows = new Map<QuickFilterDefinition, HTMLElement>();

	constructor(
		app: App,
		private quickFilters: QuickFilterDefinition[],
		private lookOf: (quickFilter: QuickFilterDefinition) => Look,
		private onChoose: (quickFilter: QuickFilterDefinition) => void,
		private actionsOf: (quickFilter: QuickFilterDefinition) => ViewAction[],
		private whyInvalid: ReadonlyMap<string, string>,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-list');
		this.setPlaceholder('Search quick filters');
		this.emptyStateText = NO_MATCH;
		// What the keys do, said at the foot of the list: the actions of a quick filter are reached without a pointer.
		this.setInstructions([
			{ command: '↑↓', purpose: 'to move' },
			{ command: '↵', purpose: 'to switch on or off' },
			{ command: 'shift ↵', purpose: 'for actions' },
			{ command: 'esc', purpose: 'to close' },
		]);
		this.scope.register(['Shift'], 'Enter', () => {
			this.showActionsOfPickedOut();
			// The keys are used up: nothing is chosen by them.
			return false;
		});
	}

	/**
	 * Goes on with what a view drawn anew gives, in place of what the list was opened with: the
	 * same quick filters, told apart by caption. What is on screen stays as it is.
	 */
	offerAnew(
		quickFilters: QuickFilterDefinition[],
		lookOf: (quickFilter: QuickFilterDefinition) => Look,
		onChoose: (quickFilter: QuickFilterDefinition) => void,
		actionsOf: (quickFilter: QuickFilterDefinition) => ViewAction[],
		whyInvalid: ReadonlyMap<string, string>,
	): void {
		this.quickFilters = quickFilters;
		this.lookOf = lookOf;
		this.onChoose = onChoose;
		this.actionsOf = actionsOf;
		this.whyInvalid = whyInvalid;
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
	 * quick filter stands: on, off, applying, unavailable or invalid. Words, so that it is not told by
	 * colour alone. Under the caption of one that is invalid, why. After the words, the button of the
	 * actions of the quick filter.
	 */
	override renderSuggestion({ item, match }: FuzzyMatch<QuickFilterDefinition>, row: HTMLElement): void {
		row.addClass('mod-complex', 'quick-filters-row');
		renderResults(row.createDiv('suggestion-content').createDiv('suggestion-title'), item.caption, match);
		const beside = row.createDiv('suggestion-aux');
		beside.createSpan('quick-filters-row-state');
		const actions = beside.createEl('button', {
			cls: ['clickable-icon', 'quick-filters-row-actions'],
			attr: { 'aria-label': `Actions for ${item.caption}`, 'aria-haspopup': 'menu' },
		});
		setIcon(actions, 'more-horizontal');
		actions.addEventListener('click', (event) => {
			// Obsidian takes any click inside a row as a choice of the row: this one is not.
			event.stopPropagation();
			this.showActionsOf(item, actions);
		});
		this.rows.set(item, row);
		this.showLook(item, row);
	}

	/** Shows the actions of the quick filter the list has picked out, as a press of the button in its row does. Nothing when the list holds no row. */
	private showActionsOfPickedOut(): void {
		for (const [quickFilter, row] of this.rows) {
			const button = row.isConnected && row.hasClass('is-selected') ? row.querySelector<HTMLElement>('.quick-filters-row-actions') : null;
			if (button) {
				this.showActionsOf(quickFilter, button);
				return;
			}
		}
	}

	/**
	 * Shows the actions of a quick filter in a menu under their button. The list stays as it is
	 * behind the menu; when one of the actions is taken, the list closes first. A menu that goes
	 * with no action taken leaves the keyboard where the list is searched.
	 */
	private showActionsOf(quickFilter: QuickFilterDefinition, button: HTMLElement): void {
		let taken = false;
		void showActions(this.actionsOf(quickFilter), button, {
			taken: () => {
				taken = true;
				this.close();
			},
			hidden: () => {
				if (!taken) {
					this.inputEl.focus();
				}
			},
		});
	}

	/**
	 * Has every row on screen say how its quick filter is drawn now. The rows stay as they are
	 * otherwise: the one picked out stays picked out, and the list stays where it was scrolled to.
	 */
	showLooks(): void {
		for (const [quickFilter, row] of this.rows) {
			if (row.isConnected) {
				this.showLook(quickFilter, row);
			}
		}
	}

	private showLook(quickFilter: QuickFilterDefinition, row: HTMLElement): void {
		const look = this.lookOf(quickFilter);
		for (const other of Object.keys(STATES)) {
			row.toggleClass(`quick-filters-row-${other}`, other === look);
		}
		row.querySelector('.quick-filters-row-state')?.setText(STATES[look]);
		const why = look === 'invalid' ? this.whyInvalid.get(quickFilter.caption) : undefined;
		const said = row.querySelector('.suggestion-note');
		if (why === undefined) {
			said?.remove();
		} else if (!said) {
			row.querySelector('.suggestion-content')?.createDiv({ cls: 'suggestion-note', text: why });
		}
	}

	/**
	 * Takes a choice and stays open, so that several quick filters can be switched in one opening.
	 * Obsidian's own list closes itself here, before it reports the choice; this one only reports it,
	 * and is closed by whoever dismisses it.
	 */
	override selectSuggestion(value: FuzzyMatch<QuickFilterDefinition>, evt: MouseEvent | KeyboardEvent): void {
		this.onChooseSuggestion(value, evt);
	}

	override onChooseItem(quickFilter: QuickFilterDefinition): void {
		if (canSwitch(this.lookOf(quickFilter))) {
			this.onChoose(quickFilter);
		}
	}
}
