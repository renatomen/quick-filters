import type { ToggleHost } from '../bases/toolbar-host';
import type { QuickFilterDefinition } from '../definitions/model';

/** What a view says, for as long as it holds, when quick filters cannot be applied in it. */
const UNAVAILABLE = 'Quick filters are unavailable: this view cannot be narrowed, so it is showing all its notes.';

/** The toggles of a view, as they are told what to show. */
export interface Toggles {
	/**
	 * Shows which quick filters are switched on, by caption. A toggle whose quick filter is not among
	 * them stops being shown as on at once. A toggle whose quick filter is among them is shown as on
	 * only when the view is known to be `narrowed` by them; until then it stays as it is drawn. A view
	 * known to be narrowed no longer says that quick filters are unavailable, and its toggles can be
	 * switched again.
	 */
	showSwitchedOn(switchedOn: string[], narrowed: boolean): void;
	/**
	 * Has the view say, in words that stay, that quick filters are unavailable in it. No toggle is
	 * shown as on, and every toggle is disabled: it stays where it is and can still be reached, and
	 * a click on it is not reported.
	 */
	showUnavailable(): void;
}

/**
 * Draws one toggle for each quick filter, none shown as on, in place of whatever the host held
 * and said before. A click on a toggle that is not disabled is reported with its quick filter; what
 * is switched on is not kept here. The toggles are told what to show with what is returned.
 */
export function drawToggles(
	host: ToggleHost,
	quickFilters: QuickFilterDefinition[],
	onClick: (quickFilter: QuickFilterDefinition) => void,
): Toggles {
	host.toggles.empty();
	host.words.empty();
	const toggles = quickFilters.map((quickFilter) => {
		const toggle = host.toggles.createEl('button', {
			cls: 'quick-filters-toggle',
			text: quickFilter.caption,
			attr: { 'aria-pressed': 'false' },
		});
		toggle.addEventListener('click', () => {
			if (toggle.getAttribute('aria-disabled') !== 'true') {
				onClick(quickFilter);
			}
		});
		return { caption: quickFilter.caption, toggle };
	});
	let unavailable: HTMLElement | null = null;
	return {
		showSwitchedOn(switchedOn, narrowed) {
			if (narrowed) {
				unavailable?.remove();
				unavailable = null;
			}
			for (const { caption, toggle } of toggles) {
				if (narrowed) {
					toggle.removeAttribute('aria-disabled');
				}
				if (!switchedOn.includes(caption)) {
					toggle.setAttribute('aria-pressed', 'false');
				} else if (narrowed) {
					toggle.setAttribute('aria-pressed', 'true');
				}
			}
		},
		showUnavailable() {
			unavailable ??= host.words.createDiv({ cls: 'quick-filters-unavailable', text: UNAVAILABLE });
			for (const { toggle } of toggles) {
				toggle.setAttribute('aria-pressed', 'false');
				// Not the `disabled` of a button, which would take the toggle out of the reach of the keyboard.
				toggle.setAttribute('aria-disabled', 'true');
			}
		},
	};
}
