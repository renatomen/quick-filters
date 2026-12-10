import type { QuickFilterDefinition } from '../definitions/model';

/** Draws one toggle for each quick filter, in place of whatever the host held before. */
export function drawToggles(host: HTMLElement, quickFilters: QuickFilterDefinition[]): void {
	host.empty();
	for (const quickFilter of quickFilters) {
		host.createEl('button', { cls: 'quick-filters-toggle', text: quickFilter.caption });
	}
}
