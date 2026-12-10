import { setIcon } from 'obsidian';
import type { ViewState } from '../bases/capability';
import type { ToggleHost } from '../bases/toolbar-host';
import type { QuickFilterDefinition } from '../definitions/model';

/** What a view says, for as long as it holds, when quick filters cannot be applied in it. */
const UNAVAILABLE = 'Quick filters are unavailable: this view cannot be narrowed, so it is showing all its notes.';

/** The toggles of a view, as they are told what to show. */
export interface Toggles {
	/**
	 * Shows which quick filters are switched on in the view, by caption, and how the view stands with
	 * them. A toggle whose quick filter is not among them is drawn as off, however the view stands.
	 * A toggle whose quick filter is among them is drawn by how the view stands:
	 *
	 * - `pending`: as applying, which is neither on nor off: its quick filter is switched on, and the
	 *   notes on screen are not known to be narrowed by it. It can be switched, and tells assistive
	 *   technology that it is busy and not pressed. A toggle already drawn as on stays so: the notes
	 *   on screen were seen narrowed by its quick filter, and still are until the view draws again.
	 * - `available`: as on. The view no longer says that quick filters are unavailable, and its
	 *   toggles can be switched again.
	 * - `unavailable`: as off and disabled, like every other toggle of the view: it stays where it
	 *   is and can still be reached, and a click on it is not reported. The view says, in words that
	 *   stay, that quick filters are unavailable in it.
	 *
	 * A view that says quick filters are unavailable goes on saying so, with its toggles as they
	 * are, while it is pending: only being seen narrowed ends that.
	 */
	show(switchedOn: string[], state: ViewState): void;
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
		show(switchedOn, state) {
			if (state === 'available') {
				unavailable?.remove();
				unavailable = null;
			} else if (state === 'unavailable') {
				unavailable ??= host.words.createDiv({
					cls: 'quick-filters-unavailable',
					text: UNAVAILABLE,
					// A name of its own, for the toggles to point at.
					attr: { id: `quick-filters-unavailable-${++reasonsShown}` },
				});
			}
			const disabled = unavailable !== null;
			for (const { caption, toggle } of toggles) {
				const switched = !disabled && switchedOn.includes(caption);
				const on = switched && (state === 'available' || toggle.getAttribute('aria-pressed') === 'true');
				toggle.setAttribute('aria-pressed', String(on));
				say(toggle, 'aria-busy', switched && !on && 'true');
				// Not the `disabled` of a button, which would take the toggle out of the reach of the keyboard.
				say(toggle, 'aria-disabled', disabled && 'true');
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
