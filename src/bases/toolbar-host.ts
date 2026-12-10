import type { BasesController } from './internals';

const HOST_CLASS = 'quick-filters-toggles';

/**
 * The element that holds the toggles of a place, made on first use: inside the toolbar of the
 * place's own header, in front of Bases' Filter button. Null when the place has no toolbar.
 */
export function toggleHostOf(controller: BasesController): HTMLElement | null {
	const toolbar = controller.viewHeaderEl.querySelector('.bases-toolbar');
	if (!toolbar) {
		return null;
	}
	const existing = toolbar.querySelector<HTMLElement>(`.${HOST_CLASS}`);
	if (existing) {
		return existing;
	}
	const host = toolbar.createDiv({ cls: HOST_CLASS });
	// Without a Filter button the host stays where it was made, at the end of the toolbar.
	toolbar.insertBefore(host, toolbar.querySelector('.bases-toolbar-filter-menu'));
	return host;
}

/** Takes the toggles of a place away, with the element that held them. */
export function removeToggleHost(controller: BasesController): void {
	controller.viewHeaderEl.querySelector(`.${HOST_CLASS}`)?.remove();
}
