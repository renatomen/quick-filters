import { FuzzySuggestModal, Notice, setIcon, type App, type FuzzyMatch } from 'obsidian';
import { ChoiceQueue } from './choice-queue';
import type { ToggleHost } from '../bases/toolbar-host';
import { drawCard, showChoice, Inspector, type Inspection } from './card';
import type { OfferedQuickFilter, QuickFilterDefinition } from '../definitions/model';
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
	offer(expected?: OfferedQuickFilter[]): string;
}

interface ListCallbacks {
	additional(expected: OfferedQuickFilter[]): QuickFilterDefinition[];
	inspect(caption: string): Inspection;
	add(caption: string): Promise<boolean>;
	pin(caption: string, pinned: boolean): Promise<boolean>;
	viewActions: ViewAction[];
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
 * whatever else the host holds: a search field in the toolbar of the view, which opens a list of the quick filters given, the ones the view offers,
 * pinned or not. The list is searched by caption. Each of its rows says how its quick filter is
 * drawn, as `lookOf` tells it, and the row of one drawn as invalid says why under its caption, as
 * `whyInvalid` holds it by caption. A quick filter chosen from the list is reported, unless it is
 * drawn as one that cannot be switched, and the list stays open: several can be chosen in one opening.
 *
 * Each row has a button of its own, called "Actions for" and the caption, which shows what
 * `actionsOf` gives for the quick filter in a menu. Pressing it chooses nothing, and the list
 * stays open for removal from this view. Other menu actions close the list first.
 *
 * The control shows how many of the quick filters are drawn as on, as a number beside its icon and
 * in what it is called, so that it stays in sight how many are narrowing the view when not every
 * toggle is. It counts the ones seen to narrow the view and no other, and shows no number for none.
 *
 * When the control the host held had the keyboard, the one drawn has it afterwards.
 *
 * A list that is open stays open when the view it is the list of is drawn anew offering what it
 * offered, as `of` tells: what is typed in it, its rows and a menu open in one of them stay as they
 * are, and it goes on with what is given here. Only changes confirmed by this list can alter the offer without closing it.
 * The list of another view is left as it is.
 */
export function drawListControl(
	app: App,
	host: ToggleHost,
	quickFilters: OfferedQuickFilter[],
	callbacks: ListCallbacks,
	whyInvalid: ReadonlyMap<string, string>,
	of: ListOf,
): ListControl {
	const held = host.controls.querySelector<HTMLElement>(`.${LIST_CONTROL_CLASS}`);
	// The host may be in a window of its own, which has its own keyboard focus.
	const hadKeyboard = !!held && held === host.controls.doc.activeElement;
	const { lookOf, viewActions } = callbacks;
	const { controls } = host;
	controls.empty();
	const icon = controls.createDiv({ cls: 'quick-filters-search-icon' });
	setIcon(icon, 'search');
	const control = controls.createEl('input', {
		cls: LIST_CONTROL_CLASS, type: 'search', placeholder: 'Filters',
		attr: { 'aria-label': LIST_CONTROL_NAME, 'aria-haspopup': 'dialog', 'aria-keyshortcuts': 'Shift+Enter' },
	});
	const count = controls.createSpan({ cls: 'quick-filters-list-count', attr: { 'aria-hidden': 'true' } });
	setIcon(controls.createDiv({ cls: 'quick-filters-chevron' }), 'chevron-down');
	const showCount = (): void => {
		const on = quickFilters.filter((quickFilter) => lookOf(quickFilter) === 'on').length;
		count.setText(on > 0 ? String(on) : '');
		control.setAttribute('aria-label', on > 0 ? `${LIST_CONTROL_NAME}: ${on} on` : LIST_CONTROL_NAME);
	};
	// The list this control opened, or took over from the control of the view drawn before, while it is open.
	let mine: QuickFilterList | null = null;
	const own = (list: QuickFilterList): void => {
		controls.addClass('is-browsing');
		list.setCloseCallback(() => {
			controls.removeClass('is-browsing');
			if (openList?.list === list) {
				openList = null;
			}
			mine = null;
		});
		openList = { list, of };
		mine = list;
	};
	if (openList?.of.view === of.view) {
		if (openList.list.matches(openList.of, of)) {
			openList.list.offerAnew(quickFilters, callbacks, whyInvalid, control);
			own(openList.list);
		} else {
			closeList();
		}
	}
	const browse = () => {
		if (mine) return;
		const list = new QuickFilterList(app, quickFilters, callbacks, whyInvalid, control);
		own(list);
		const words = control.value;
		control.value = '';
		list.open();
		if (words) {
			list.inputEl.value = words;
			list.inputEl.dispatchEvent(new Event('input', { bubbles: true }));
		}
	};
	control.onclick = browse;
	// Keep focus in this window until the user finishes composing the search text.
	control.oninput = (event) => {
		if (!('isComposing' in event && event.isComposing) && control.value) browse();
	};
	control.addEventListener('compositionend', () => {
		if (control.value) browse();
	});
	control.onkeydown = (event) => {
		if (event.isComposing || !['Enter', 'ArrowDown'].includes(event.key)) return;
		event.preventDefault();
		event.stopPropagation();
		if (event.shiftKey && event.key === 'Enter') void showActions(viewActions, control);
		else browse();
	};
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
	private readonly inspector: Inspector;
	private entire = false;
	private readonly saving = new Set<string>();
	private readonly saves = new ChoiceQueue();

	constructor(
		app: App,
		private quickFilters: OfferedQuickFilter[],
		private callbacks: ListCallbacks,
		private whyInvalid: ReadonlyMap<string, string>,
		private control: HTMLElement,
	) {
		super(app);
		this.modalEl.addClass('quick-filters-list');
		this.setPlaceholder('Search quick filters');
		this.emptyStateText = NO_MATCH;
		this.inspector = new Inspector(this.modalEl, (caption) => {
			const details = this.callbacks.inspect(caption);
			return {
				...details,
				open: (mode) => {
					this.close();
					details.open(mode);
				},
			};
		});
		this.inputEl.addEventListener('input', () => {
			this.inspector.clear();
			this.rows.clear();
		}, true);
		this.addTools();
		// What the keys do, said at the foot of the list: the actions of a quick filter are reached without a pointer.
		this.setInstructions([
			{ command: '↑↓', purpose: 'to move' },
			{ command: '↵', purpose: 'to switch on or off' },
			{ command: 'shift ↵', purpose: 'for actions' },
			{ command: 'esc', purpose: 'to close' },
		]);
		this.scope.register(['Mod'], 'Enter', () => {
			for (const [item, row] of this.rows) {
				if (row.isConnected && row.hasClass('is-selected')) this.inspector.inspect(row, item);
			}
			return false;
		});
		this.scope.register(['Shift'], 'Enter', () => {
			this.showActionsOfPickedOut();
			// The keys are used up: nothing is chosen by them.
			return false;
		});
	}

	// Bases redraws after the save settles. Accept exactly the choices this list has confirmed.
	matches(previous: ListOf, next: ListOf): boolean {
		return previous.offer(this.quickFilters) === next.offer();
	}

	/**
	 * Goes on with what a view drawn anew gives, in place of what the list was opened with: the
	 * same quick filters, told apart by caption. What is on screen stays as it is.
	 */
	offerAnew(quickFilters: OfferedQuickFilter[], callbacks: ListCallbacks, whyInvalid: ReadonlyMap<string, string>, control: HTMLElement): void {
		this.quickFilters = quickFilters;
		this.callbacks = callbacks;
		this.whyInvalid = whyInvalid;
		this.control = control;
	}

	private addTools(): void {
		const tools = this.modalEl.createDiv({ cls: 'quick-filters-tools' });
		this.inputEl.parentElement?.after(tools);
		this.addScopes(tools);
		const create = tools.createEl('button', { cls: 'mod-cta quick-filters-new', text: '+ New', attr: { 'aria-label': 'New quick filter' } });
		create.onclick = () => void this.createFilter();
		const menu = tools.createEl('button', {
			cls: 'clickable-icon quick-filters-actions-button',
			attr: { 'aria-label': 'Quick filter actions', 'aria-haspopup': 'menu' },
		});
		setIcon(menu, 'more-horizontal');
		menu.onclick = () => {
			this.close();
			void showActions(this.callbacks.viewActions, this.control);
		};
	}

	private addScopes(tools: HTMLElement): void {
		const group = tools.createDiv({ cls: 'quick-filters-scopes', attr: { role: 'group', 'aria-label': 'Search in' } });
		const here = group.createEl('button', { text: 'This view', attr: { 'aria-pressed': 'true' } });
		const all = group.createEl('button', { text: 'Entire base', attr: { 'aria-pressed': 'false' } });
		const choose = (entire: boolean) => {
			this.entire = entire;
			here.setAttribute('aria-pressed', String(!entire));
			all.setAttribute('aria-pressed', String(entire));
			this.inputEl.dispatchEvent(new Event('input', { bubbles: true }));
			this.inputEl.focus();
		};
		here.onclick = () => choose(false);
		all.onclick = () => choose(true);
	}

	override onClose(): void {
		this.inspector.clear();
		super.onClose();
	}

	private async createFilter(): Promise<void> {
		const create = this.callbacks.viewActions.find((action) => action.kind === 'create');
		if (!create) return;
		const problem = await create.withheld?.();
		if (problem) {
			new Notice(problem);
			return;
		}
		this.close();
		void create.take();
	}

	override getItems(): QuickFilterDefinition[] {
		return this.entire ? [...this.quickFilters, ...this.callbacks.additional(this.quickFilters)] : this.quickFilters;
	}

	override getItemText(quickFilter: QuickFilterDefinition): string {
		return quickFilter.caption;
	}

	override renderSuggestion(value: FuzzyMatch<QuickFilterDefinition>, row: HTMLElement): void {
		const { item } = value;
		const pinned = 'pinned' in item && typeof item.pinned === 'boolean' ? item.pinned : undefined;
		drawCard(row, value, pinned, {
			inspect: () => this.inspector.inspect(row, item),
			add: () => this.saveChoice(item),
			switch: () => this.onChooseItem(item),
			pin: () => this.saveChoice(item, !this.choice(item)?.pinned),
			menu: (button) => this.showActionsOf(item, button),
		});
		this.rows.set(item, row);
		showChoice(row, item.caption, pinned, this.saving.has(item.caption));
		if (pinned !== undefined) this.showLook(item, row);
	}

	private choice(item: QuickFilterDefinition): OfferedQuickFilter | undefined {
		return this.quickFilters.find(({ caption }) => caption === item.caption);
	}

	private saveChoice(item: QuickFilterDefinition, pinned?: boolean): void {
		const { caption } = item;
		const callbacks = this.callbacks;
		this.queueChoice(caption, async () => {
			if (pinned === undefined) {
				if (!(await callbacks.add(caption))) return false;
				this.quickFilters = [...this.quickFilters, { ...item, pinned: false }];
			} else {
				if (!(await callbacks.pin(caption, pinned))) return false;
				this.quickFilters = this.quickFilters.map((filter) => filter.caption === caption ? { ...filter, pinned } : filter);
			}
			return true;
		});
	}

	private queueChoice(caption: string, save: () => Promise<boolean>): void {
		if (this.saving.has(caption)) return;
		this.saving.add(caption);
		this.refreshChoice(caption);
		void this.saves.run(save).catch(() => {
			new Notice('Could not confirm the change. Check the base before trying again.');
		}).finally(() => {
			this.saving.delete(caption);
			this.refreshChoice(caption);
		});
	}

	private refreshChoice(caption: string): void {
		for (const [item, row] of this.rows) {
			if (item.caption === caption) showChoice(row, caption, this.choice(item)?.pinned, this.saving.has(caption));
		}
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

	private showActionsOf(quickFilter: QuickFilterDefinition, button: HTMLElement): void {
		const { caption } = quickFilter;
		if (this.saving.has(caption)) return;
		let closing = false;
		void showActions(this.callbacks.actionsOf(quickFilter), button, {
			take: (action) => {
				if (action.kind === 'remove') {
					this.queueChoice(caption, async () => {
						if (!(await action.take())) return false;
						this.removed(caption);
						return true;
					});
					return;
				}
				closing = true;
				this.close();
				action.take();
			},
			hidden: () => {
				if (!closing) this.inputEl.focus();
			},
		});
	}

	private removed(caption: string): void {
		this.quickFilters = this.quickFilters.filter((filter) => filter.caption !== caption);
		if (!this.modalEl.isConnected) return;
		// Rebuild Obsidian's keyboard choices as well as the cards, keeping the same search.
		const top = this.resultContainerEl.scrollTop;
		this.inputEl.dispatchEvent(new Event('input', { bubbles: true }));
		this.resultContainerEl.scrollTop = top;
	}

	/**
	 * Has every row on screen say how its quick filter is drawn now. The rows stay as they are
	 * otherwise: the one picked out stays picked out, and the list stays where it was scrolled to.
	 */
	showLooks(): void {
		this.inspector.refresh();
		for (const [quickFilter, row] of this.rows) {
			if (row.isConnected && row.querySelector('.quick-filters-row-state')) {
				this.showLook(quickFilter, row);
			}
		}
	}

	private showLook(quickFilter: QuickFilterDefinition, row: HTMLElement): void {
		const look = this.callbacks.lookOf(quickFilter);
		for (const other of Object.keys(STATES)) {
			row.toggleClass(`quick-filters-row-${other}`, other === look);
		}
		const state = row.querySelector('.quick-filters-row-state');
		state?.setText(STATES[look]);
		state?.setAttribute('aria-pressed', String(look === 'on'));
		state?.setAttribute('aria-disabled', String(!canSwitch(look)));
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
		if (!('pinned' in quickFilter)) {
			const row = this.rows.get(quickFilter);
			if (row) this.inspector.inspect(row, quickFilter);
		} else if (canSwitch(this.callbacks.lookOf(quickFilter))) {
			this.callbacks.onChoose(quickFilter);
		}
	}
}
