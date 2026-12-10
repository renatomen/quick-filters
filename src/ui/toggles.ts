import type { QuickFilterDefinition } from '../definitions/model';

/**
 * Draws one toggle for each quick filter, none shown as on, in place of whatever the host held
 * before. Each click switches a quick filter on or off and reports the ones that are switched on now.
 *
 * A toggle is shown as on only once the view is known to be narrowed: the report comes with
 * `showAsOn`, to be called when the view has been seen to show only notes that meet every quick
 * filter reported. Only the latest report may be answered. A toggle switched off stops being
 * shown as on at the click.
 */
export function drawToggles(
	host: HTMLElement,
	quickFilters: QuickFilterDefinition[],
	onSwitch: (switchedOn: QuickFilterDefinition[], showAsOn: () => void) => void,
): void {
	host.empty();
	const switchedOn = new Map<QuickFilterDefinition, HTMLElement>();
	for (const quickFilter of quickFilters) {
		const toggle = host.createEl('button', {
			cls: 'quick-filters-toggle',
			text: quickFilter.caption,
			attr: { 'aria-pressed': 'false' },
		});
		toggle.addEventListener('click', () => {
			if (switchedOn.delete(quickFilter)) {
				toggle.setAttribute('aria-pressed', 'false');
			} else {
				switchedOn.set(quickFilter, toggle);
			}
			onSwitch([...switchedOn.keys()], () => {
				for (const confirmed of switchedOn.values()) {
					confirmed.setAttribute('aria-pressed', 'true');
				}
			});
		});
	}
}
