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
}

/**
 * The host of a place, made on first use. Null when the place has no toolbar, and when the place
 * hides its host: nothing of quick filters is left in it then, since nobody could see it there.
 *
 * On a phone the controls and toggles are in a row of their own right under the header (KTD4's
 * fallback row), not in the toolbar: Bases' toolbar there has room beside its own buttons for one
 * short toggle at most, and a toggle as high as a finger needs would make it higher than its own buttons.
 */
export function toggleHostOf(controller: BasesController): ToggleHost | null {
	const header = controller.viewHeaderEl;
	const toolbar = header.querySelector(TOOLBAR);
	const holder = Platform.isPhone ? rowOf(controller, true) : toolbar;
	if (!holder || hidesHost(controller)) {
		emptyToggleHost(controller);
		return null;
	}
	let toggles = holder.querySelector<HTMLElement>(`.${TOGGLES_CLASS}`);
	if (!toggles) {
		toggles = holder.createDiv({ cls: TOGGLES_CLASS });
		// Without a Filter button the toggles stay where they were made, at the end of the toolbar or the row.
		holder.insertBefore(toggles, holder.querySelector(':scope > .bases-toolbar-filter-menu'));
	}
	let controls = holder.querySelector<HTMLElement>(`.${CONTROLS_CLASS}`);
	if (!controls) {
		controls = createDiv({ cls: CONTROLS_CLASS });
		holder.insertBefore(controls, toggles);
	}
	let words = wordsOf(controller);
	if (!words) {
		words = createDiv({ cls: WORDS_CLASS });
		(rowOf(controller, false) ?? header).insertAdjacentElement('afterend', words);
	}
	return { controls, toggles, words };
}

/**
 * Whether the place is drawn while what holds its quick filters, its toolbar or its row, is not:
 * something, such as a CSS snippet, hides it there. A place that is not drawn at all, such as a tab
 * behind another, hides nothing: what holds its quick filters is drawn with it once it is shown.
 */
export function hidesHost(controller: BasesController): boolean {
	const holder = Platform.isPhone ? rowOf(controller, true) : controller.viewHeaderEl.querySelector(TOOLBAR);
	return isDrawn(controller.viewContainerEl) && !(holder && isDrawn(holder));
}

/**
 * The elements of a place that `hidesHost` looks at: the container of its view, and what holds its
 * quick filters when there is one. Each changes size when it starts or stops being drawn.
 */
export function drawingOfHost(controller: BasesController): Element[] {
	const holder = Platform.isPhone ? rowOf(controller, true) : controller.viewHeaderEl.querySelector(TOOLBAR);
	return holder ? [controller.viewContainerEl, holder] : [controller.viewContainerEl];
}

/** Whether an element is drawn: it has a box on the page, so neither it nor anything it sits in is left out of the drawing. */
function isDrawn(element: Element): boolean {
	return element.getClientRects().length > 0;
}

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
}

/** Takes the controls and toggles of a place away, and what it says about its quick filters; a row of its own stays, empty. */
function emptyToggleHost(controller: BasesController): void {
	const places = [controller.viewHeaderEl, rowOf(controller, false)];
	for (const holder of places) {
		holder?.querySelector(`:scope .${CONTROLS_CLASS}`)?.remove();
		holder?.querySelector(`:scope .${TOGGLES_CLASS}`)?.remove();
	}
	wordsOf(controller)?.remove();
}

/** The line under the header of a place, and under its row when it has one, when it has been made. */
function wordsOf(controller: BasesController): HTMLElement | null {
	const next = (rowOf(controller, false) ?? controller.viewHeaderEl).nextElementSibling;
	return next?.classList.contains(WORDS_CLASS) ? (next as HTMLElement) : null;
}
