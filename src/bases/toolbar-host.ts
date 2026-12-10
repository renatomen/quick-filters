import type { BasesController } from './internals';

const TOGGLES_CLASS = 'quick-filters-toggles';
const WORDS_CLASS = 'quick-filters-words';

/** Where a place shows its quick filters. */
export interface ToggleHost {
	/** Holds the toggles: inside the toolbar of the place's own header, in front of Bases' Filter button. */
	toggles: HTMLElement;
	/**
	 * Holds what the place says about its quick filters in whole sentences: a line of its own right
	 * under the header. The toolbar has no room for a sentence, and the header is one line high.
	 */
	words: HTMLElement;
}

/** The host of a place, made on first use. Null when the place has no toolbar. */
export function toggleHostOf(controller: BasesController): ToggleHost | null {
	const header = controller.viewHeaderEl;
	const toolbar = header.querySelector('.bases-toolbar');
	if (!toolbar) {
		return null;
	}
	let toggles = toolbar.querySelector<HTMLElement>(`.${TOGGLES_CLASS}`);
	if (!toggles) {
		toggles = toolbar.createDiv({ cls: TOGGLES_CLASS });
		// Without a Filter button the toggles stay where they were made, at the end of the toolbar.
		toolbar.insertBefore(toggles, toolbar.querySelector('.bases-toolbar-filter-menu'));
	}
	let words = wordsOf(controller);
	if (!words) {
		words = createDiv({ cls: WORDS_CLASS });
		header.insertAdjacentElement('afterend', words);
	}
	return { toggles, words };
}

/** Takes the toggles of a place away, and what it says about its quick filters, with the elements that held them. */
export function removeToggleHost(controller: BasesController): void {
	controller.viewHeaderEl.querySelector(`.${TOGGLES_CLASS}`)?.remove();
	wordsOf(controller)?.remove();
}

/** The line under the header of a place, when it has been made. */
function wordsOf(controller: BasesController): HTMLElement | null {
	const next = controller.viewHeaderEl.nextElementSibling;
	return next?.classList.contains(WORDS_CLASS) ? (next as HTMLElement) : null;
}
