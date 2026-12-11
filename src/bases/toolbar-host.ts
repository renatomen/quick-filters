import { Platform } from 'obsidian';
import type { BasesController } from './internals';

const CONTROLS_CLASS = 'quick-filters-controls';
const TOGGLES_CLASS = 'quick-filters-toggles';
const WORDS_CLASS = 'quick-filters-words';
const ROW_CLASS = 'quick-filters-row';

/** Where a place shows its quick filters. */
export interface ToggleHost {
	/**
	 * Holds the controls a place has whatever its view offers: in front of the toggles, and apart from
	 * them, so that it stays where it is however many toggles there are.
	 */
	controls: HTMLElement;
	/**
	 * Holds the toggles: inside the toolbar of the place's own header, in front of Bases' Filter button,
	 * or in the row of the place's own right under its header.
	 */
	toggles: HTMLElement;
	/**
	 * Holds what the place says about its quick filters in whole sentences: a line of its own under the
	 * header, and under the row when there is one. The toolbar has no room for a sentence, and the header is one line high.
	 */
	words: HTMLElement;
	/**
	 * Looks, once the toggles are drawn, whether they and the controls stay in the toolbar: they move
	 * for good to the row of the place's own when the toggles do not fit there. Returns the row when
	 * they move to it now.
	 */
	settle(): HTMLElement | null;
}

/** The places whose controls and toggles have moved to the row of their own, for good. */
const inRow = new WeakSet<BasesController>();

/**
 * The host of a place, made on first use. Null when the place hides its host: nothing of quick
 * filters is left in it then, since nobody could see it there.
 *
 * The controls and toggles go in the toolbar of the place, unless they do not fit there (`settle`),
 * and then in a row of their own right under the header, KTD4's fallback row. On a phone they always
 * go in the row: Bases' toolbar there has room beside its own buttons for one short toggle at most,
 * and a toggle as high as a finger needs would make it higher than its own buttons. Where the toolbar
 * cannot be found, as in a release of Obsidian that marks it otherwise, they go in the row too.
 */
export function toggleHostOf(controller: BasesController): ToggleHost | null {
	const holder = holderOf(controller);
	if (hidesHost(controller)) {
		emptyToggleHost(controller);
		return null;
	}
	// Made once, and moved should what holds them change: a toolbar Bases draws only after the place was first looked at.
	let toggles = ownOf(controller, TOGGLES_CLASS);
	if (toggles?.parentElement !== holder) {
		toggles ??= createDiv({ cls: TOGGLES_CLASS });
		// Without a Filter button the toggles go at the end of the toolbar or the row.
		holder.insertBefore(toggles, holder.querySelector(':scope > .bases-toolbar-filter-menu'));
	}
	let controls = ownOf(controller, CONTROLS_CLASS);
	if (controls?.nextElementSibling !== toggles) {
		controls ??= createDiv({ cls: CONTROLS_CLASS });
		toggles.before(controls);
	}
	let words = wordsOf(controller);
	if (!words) {
		words = createDiv({ cls: WORDS_CLASS });
		(rowOf(controller, false) ?? controller.viewHeaderEl).insertAdjacentElement('afterend', words);
	}
	return { controls, toggles, words, settle: () => settleHost(controller) };
}

/**
 * Moves the controls and toggles of a place from its toolbar to the row of the place's own, for good,
 * when the toolbar is drawn with toggles in it that are not whole there, and returns the row; null
 * otherwise. Called whenever the toggles may have lost room: when they are drawn, and when they, the
 * toolbar or the place change size.
 */
export function settleHost(controller: BasesController): HTMLElement | null {
	const toolbar = controller.viewHeaderEl.querySelector(TOOLBAR);
	if (Platform.isPhone || !toolbar || inRow.has(controller)) {
		return null;
	}
	const toggles = toolbar.querySelector<HTMLElement>(`:scope > .${TOGGLES_CLASS}`);
	const controls = toolbar.querySelector<HTMLElement>(`:scope > .${CONTROLS_CLASS}`);
	// The toggles give up their room before Bases' own items do, and scroll when they have less than they need.
	if (!toggles || !controls || !isDrawn(toggles) || toggles.scrollWidth - toggles.clientWidth <= SHORTFALL_PX) {
		return null;
	}
	inRow.add(controller);
	// A control that is moved loses the keyboard: the one that had it has it again.
	const focused = controller.viewHeaderEl.doc.activeElement;
	const row = rowOf(controller, true);
	row.append(controls, toggles);
	// Told by what is asked of it: an element in another window of Obsidian is no HTMLElement of this one.
	if (focused && row.contains(focused)) {
		(focused as HTMLElement).focus();
	}
	return row;
}

/** What holds the controls and toggles of a place: its toolbar, or its row where they are not in the toolbar or it cannot be found. */
function holderOf(controller: BasesController): HTMLElement {
	const toolbar = controller.viewHeaderEl.querySelector<HTMLElement>(TOOLBAR);
	if (Platform.isPhone || inRow.has(controller) || !toolbar) {
		return rowOf(controller, true);
	}
	return toolbar;
}

/**
 * Whether the place is drawn while what holds its quick filters, its toolbar or its row, is not:
 * something, such as a CSS snippet, hides it there. A place that is not drawn at all, such as a tab
 * behind another, hides nothing: what holds its quick filters is drawn with it once it is shown.
 */
export function hidesHost(controller: BasesController): boolean {
	return isDrawn(controller.viewContainerEl) && !isDrawn(holderOf(controller));
}

/**
 * The elements of a place that `hidesHost` looks at: the container of its view, and what holds its
 * quick filters. Each changes size when it starts or stops being drawn.
 */
export function drawingOfHost(controller: BasesController): Element[] {
	const holder = holderOf(controller);
	// Toggles in a toolbar change size when they lose room in it, and may no longer fit.
	const toggles = holder.matches(TOOLBAR) ? holder.querySelector(`:scope > .${TOGGLES_CLASS}`) : null;
	return [controller.viewContainerEl, holder, ...(toggles ? [toggles] : [])];
}

/** Whether an element is drawn: it has a box on the page, so neither it nor anything it sits in is left out of the drawing. */
function isDrawn(element: Element): boolean {
	return element.getClientRects().length > 0;
}

/**
 * How many pixels toggles in a toolbar may lack and still be whole to the eye: what is cut is padding.
 * Bases' toolbar runs 2 pixels past its width of itself at every size probed, and the toggles give them up.
 */
const SHORTFALL_PX = 4;

/** What Bases marks the toolbar of a place with, in the header of the place. */
const TOOLBAR = '.bases-toolbar';

/**
 * The row of a place's own right under its header, made when asked to and not there yet. It stays
 * while the place hides it, empty, so that it can be seen to be drawn again.
 */
function rowOf(controller: BasesController, make: true): HTMLElement;
function rowOf(controller: BasesController, make: false): HTMLElement | null;
function rowOf(controller: BasesController, make: boolean): HTMLElement | null {
	const next = controller.viewHeaderEl.nextElementSibling;
	if (next?.classList.contains(ROW_CLASS)) {
		return next as HTMLElement;
	}
	if (!make) {
		return null;
	}
	const row = createDiv({ cls: ROW_CLASS });
	controller.viewHeaderEl.insertAdjacentElement('afterend', row);
	return row;
}

/** Takes the controls and toggles of a place away, and what it says about its quick filters, with the elements that held them. */
export function removeToggleHost(controller: BasesController): void {
	emptyToggleHost(controller);
	rowOf(controller, false)?.remove();
	inRow.delete(controller);
}

/** Takes the controls and toggles of a place away, and what it says about its quick filters; a row of its own stays, empty. */
function emptyToggleHost(controller: BasesController): void {
	for (const holder of [controller.viewHeaderEl, rowOf(controller, false)]) {
		holder?.querySelector(`.${CONTROLS_CLASS}`)?.remove();
		holder?.querySelector(`.${TOGGLES_CLASS}`)?.remove();
	}
	wordsOf(controller)?.remove();
}

/** The element of quick filters with the given class in the header of a place or in its row, when it has been made. */
function ownOf(controller: BasesController, cls: string): HTMLElement | null {
	return controller.viewHeaderEl.querySelector<HTMLElement>(`.${cls}`) ?? rowOf(controller, false)?.querySelector<HTMLElement>(`.${cls}`) ?? null;
}

/** The line under the header of a place, and under its row when it has one, when it has been made. */
function wordsOf(controller: BasesController): HTMLElement | null {
	const next = (rowOf(controller, false) ?? controller.viewHeaderEl).nextElementSibling;
	return next?.classList.contains(WORDS_CLASS) ? (next as HTMLElement) : null;
}
