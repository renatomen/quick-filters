import type { QuickFilterDefinition } from '../definitions/model';

/**
 * Shows which quick filters are switched on, by caption. A toggle whose quick filter is not among
 * them stops being shown as on at once. A toggle whose quick filter is among them is shown as on
 * only when the view is known to be `narrowed` by them; until then it stays as it is drawn.
 */
export type ShowSwitchedOn = (switchedOn: string[], narrowed: boolean) => void;

/**
 * Draws one toggle for each quick filter, none shown as on, in place of whatever the host held
 * before. A click on a toggle is reported with its quick filter; what is switched on is not kept
 * here. The toggles are told what to show with what is returned.
 */
export function drawToggles(
	host: HTMLElement,
	quickFilters: QuickFilterDefinition[],
	onClick: (quickFilter: QuickFilterDefinition) => void,
): ShowSwitchedOn {
	host.empty();
	const toggles = quickFilters.map((quickFilter) => {
		const toggle = host.createEl('button', {
			cls: 'quick-filters-toggle',
			text: quickFilter.caption,
			attr: { 'aria-pressed': 'false' },
		});
		toggle.addEventListener('click', () => onClick(quickFilter));
		return { caption: quickFilter.caption, toggle };
	});
	return (switchedOn, narrowed) => {
		for (const { caption, toggle } of toggles) {
			if (!switchedOn.includes(caption)) {
				toggle.setAttribute('aria-pressed', 'false');
			} else if (narrowed) {
				toggle.setAttribute('aria-pressed', 'true');
			}
		}
	};
}
