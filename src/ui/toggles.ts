import type { QuickFilterDefinition } from '../definitions/model';

/**
 * Draws one toggle for each quick filter, all switched off, in place of whatever the host held
 * before. Each click switches a quick filter on or off and reports the ones that are on now.
 */
export function drawToggles(
	host: HTMLElement,
	quickFilters: QuickFilterDefinition[],
	onSwitch: (switchedOn: QuickFilterDefinition[]) => void,
): void {
	host.empty();
	const switchedOn = new Set<QuickFilterDefinition>();
	for (const quickFilter of quickFilters) {
		const toggle = host.createEl('button', {
			cls: 'quick-filters-toggle',
			text: quickFilter.caption,
			attr: { 'aria-pressed': 'false' },
		});
		toggle.addEventListener('click', () => {
			const on = !switchedOn.delete(quickFilter);
			if (on) {
				switchedOn.add(quickFilter);
			}
			toggle.setAttribute('aria-pressed', String(on));
			onSwitch([...switchedOn]);
		});
	}
}
