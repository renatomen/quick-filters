import { setIcon } from 'obsidian';
import type { ToggleHost } from '../bases/toolbar-host';
import type { QuickFilterDefinition } from '../definitions/model';
import type { Look } from './looks';

/** What a view says, for as long as it holds, when quick filters cannot be applied in it. */
const UNAVAILABLE = 'Quick filters are unavailable: this view cannot be narrowed, so it is showing all its notes.';

/** The toggles of a view, as they are told what to show. */
export interface Toggles {
	/**
	 * Draws each toggle as its quick filter is to be drawn, by caption:
	 *
	 * - `off`: as not pressed.
	 * - `applying`: as neither on nor off. It can be switched, and tells assistive technology that
	 *   it is busy and not pressed.
	 * - `on`: as pressed.
	 * - `disabled`: as not pressed and disabled: it stays where it is and can still be reached, and
	 *   a click on it is not reported.
	 *
	 * While any quick filter of the view is disabled, the view says, in words that stay, that quick
	 * filters are unavailable in it, and every toggle is described by those words.
	 */
	show(looks: ReadonlyMap<string, Look>): void;
}

/**
 * Draws one toggle for each quick filter, none shown as on, in place of whatever the host held
 * and said before. A click on a toggle that is not disabled is reported with its quick filter; what
 * is switched on is not kept here. The toggles are told what to show with what is returned.
 *
 * When one of the toggles the host held had the keyboard, the toggle drawn for the quick filter of
 * the same caption has it afterwards; when none is drawn for it, the keyboard is left to Obsidian.
 */
export function drawToggles(
	host: ToggleHost,
	quickFilters: QuickFilterDefinition[],
	onClick: (quickFilter: QuickFilterDefinition) => void,
): Toggles {
	const hadKeyboard = captionWithKeyboard(host);
	host.toggles.empty();
	host.words.empty();
	const toggles = quickFilters.map((quickFilter) => {
		const toggle = host.toggles.createEl('button', {
			cls: 'quick-filters-toggle',
			attr: { 'aria-pressed': 'false' },
		});
		// The mark of on, in front of the caption: the styles draw it on a toggle that says it is pressed,
		// so that on is not told by colour alone. Assistive technology is told by the pressed state, not by the mark.
		setIcon(toggle.createSpan({ cls: 'quick-filters-toggle-mark', attr: { 'aria-hidden': 'true' } }), 'check');
		toggle.appendText(quickFilter.caption);
		toggle.addEventListener('click', () => {
			if (toggle.getAttribute('aria-disabled') !== 'true') {
				onClick(quickFilter);
			}
		});
		captions.set(toggle, quickFilter.caption);
		return { caption: quickFilter.caption, toggle };
	});
	toggles.find(({ caption }) => caption === hadKeyboard)?.toggle.focus();
	let unavailable: HTMLElement | null = null;
	return {
		show(looks) {
			if (Array.from(looks.values()).includes('disabled')) {
				unavailable ??= host.words.createDiv({
					cls: 'quick-filters-unavailable',
					text: UNAVAILABLE,
					// A name of its own, for the toggles to point at.
					attr: { id: `quick-filters-unavailable-${++reasonsShown}` },
				});
			} else {
				unavailable?.remove();
				unavailable = null;
			}
			for (const { caption, toggle } of toggles) {
				const look = looks.get(caption);
				toggle.setAttribute('aria-pressed', String(look === 'on'));
				say(toggle, 'aria-busy', look === 'applying' && 'true');
				// Not the `disabled` of a button, which would take the toggle out of the reach of the keyboard.
				say(toggle, 'aria-disabled', look === 'disabled' && 'true');
				// A disabled toggle is described by the reason the view gives: whoever gets to it is told why.
				say(toggle, 'aria-describedby', unavailable?.id);
			}
		},
	};
}

/** The caption of the quick filter each toggle on screen was drawn for. */
const captions = new WeakMap<Element, string>();

/** The caption of the quick filter whose toggle in a host has the keyboard, when one of them has it. */
function captionWithKeyboard(host: ToggleHost): string | undefined {
	// The host may be in a window of its own, which has its own keyboard focus.
	const active = host.toggles.doc.activeElement;
	return active && host.toggles.contains(active) ? captions.get(active) : undefined;
}

/** How many times a view has started saying why quick filters are unavailable in it, wherever it is on screen. */
let reasonsShown = 0;

/** Has an element say something about itself to assistive technology, or nothing when there is nothing to say. */
function say(element: HTMLElement, attribute: string, value: string | false | undefined): void {
	if (value) {
		element.setAttribute(attribute, value);
	} else {
		element.removeAttribute(attribute);
	}
}
