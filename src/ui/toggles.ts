import type { ToggleHost } from '../bases/toolbar-host';
import type { OfferedQuickFilter } from '../definitions/model';
import { showActions, type ViewAction } from './menu';
import { canSwitch, type Look } from './looks';

/** What a view says, for as long as it holds, when quick filters cannot be applied in it. */
const UNAVAILABLE = 'Quick filters are unavailable: this view cannot be narrowed, so it is showing all its notes.';

const UNAVAILABLE_CLASS = 'quick-filters-unavailable';

/** What a view says, for as long as it holds, of a quick filter it has a toggle for and whose criteria Bases cannot understand. */
const invalidSaid = (caption: string, why: string): string => `"${caption}" is invalid and cannot be switched on: ${why}`;

const INVALID_CLASS = 'quick-filters-invalid';

/** The toggles of a view, as they are told what to show. */
export interface Toggles {
	/**
	 * Gives a toggle to each quick filter that is not pinned and is to be drawn as applying or as on,
	 * after the toggles of the pinned ones and in the order the view offers them, and takes the
	 * toggle of one that is no longer to be drawn so out of the view: a view shows every quick filter
	 * that is narrowing it, and of the ones that are not pinned no other. When a toggle taken out had
	 * the keyboard, the control of the list of the view has it afterwards. Then draws each toggle as
	 * its quick filter is to be drawn, by caption:
	 *
	 * - `off`: as not pressed.
	 * - `applying`: as neither on nor off. It can be switched, and tells assistive technology that
	 *   it is busy and not pressed.
	 * - `on`: as pressed.
	 * - `disabled`: as not pressed and disabled: it stays where it is and can still be reached, and
	 *   a click on it is not reported.
	 * - `invalid`: as `disabled`.
	 *
	 * While any quick filter of the view is disabled, the view says, in words that stay, that quick
	 * filters are unavailable in it, and every toggle is described by those words. For each toggle
	 * drawn as invalid the view says, in words that stay, that its quick filter is invalid and why,
	 * and the toggle is described by those words.
	 */
	show(looks: ReadonlyMap<string, Look>): void;
}

/**
 * Draws one toggle for each pinned quick filter of the ones a view offers, none shown as on, in
 * place of the toggles the host held and of what they said about quick filters being unavailable
 * or invalid. A click on a toggle that can be switched is reported with its quick filter; what is
 * switched on is not kept here. The toggles are told what to show with what is returned, which
 * also gives a toggle to a quick filter that is not pinned while it narrows the view. `whyInvalid`
 * holds, by caption, why Bases cannot understand the criteria of each quick filter it cannot.
 *
 * When one of the toggles the host held had the keyboard, the toggle drawn for the quick filter of
 * the same caption has it afterwards, also when that toggle is only drawn at the first showing;
 * when none is drawn for it, the keyboard is left to Obsidian.
 */
export function drawToggles(
	host: ToggleHost,
	quickFilters: OfferedQuickFilter[],
	onClick: (quickFilter: OfferedQuickFilter) => void,
	whyInvalid: ReadonlyMap<string, string>,
	actionsOf: (quickFilter: OfferedQuickFilter) => ViewAction[],
): Toggles {
	// The caption whose toggle is to have the keyboard again, until the toggles have been shown once.
	let keyboardFor = captionWithKeyboard(host);
	host.toggles.empty();
	// The line of words holds more than this: only what the toggles before these said goes.
	host.words.querySelector(`.${UNAVAILABLE_CLASS}`)?.remove();
	host.words.querySelectorAll(`.${INVALID_CLASS}`).forEach((said) => said.remove());
	const toggles = new Map<OfferedQuickFilter, HTMLElement>();
	// The quick filter whose toggle was last pressed, until it is drawn as on or off: kept in sight meanwhile.
	let pressed: OfferedQuickFilter | null = null;
	const draw = (quickFilter: OfferedQuickFilter, before: HTMLElement | null): void => {
		const toggle = createEl('button', {
			cls: 'quick-filters-toggle',
			attr: { 'aria-pressed': 'false' },
		});
		// The caption alone: the styles tell on from off by a filled pill or an outlined one, not by colour
		// alone. Assistive technology is told by the pressed state.
		toggle.appendText(quickFilter.caption);
		pillActions(toggle, () => actionsOf(quickFilter));
		toggle.addEventListener('click', () => {
			if (toggle.getAttribute('aria-disabled') !== 'true') {
				pressed = quickFilter;
				onClick(quickFilter);
			}
		});
		captions.set(toggle, quickFilter.caption);
		toggles.set(quickFilter, toggle);
		host.toggles.insertBefore(toggle, before);
		if (quickFilter.caption === keyboardFor) {
			toggle.focus();
		}
	};
	for (const quickFilter of quickFilters) {
		if (quickFilter.pinned) {
			draw(quickFilter, null);
		}
	}
	let unavailable: HTMLElement | null = null;
	// What the view says of each toggle drawn as invalid, by caption.
	const invalid = new Map<string, HTMLElement>();
	return {
		show(looks) {
			// A quick filter that is not pinned has a toggle while it narrows the view, or is about to, and no longer.
			const notPinned = quickFilters.filter((quickFilter) => !quickFilter.pinned);
			notPinned.forEach((quickFilter, index) => {
				const look = looks.get(quickFilter.caption);
				const shown = look === 'on' || look === 'applying';
				const toggle = toggles.get(quickFilter);
				if (shown && !toggle) {
					// In front of the toggle of the next one in the order of the view that has one.
					const next = notPinned.slice(index + 1).find((later) => toggles.has(later));
					draw(quickFilter, (next && toggles.get(next)) ?? null);
				} else if (!shown && toggle) {
					// The host may be in a window of its own, which has its own keyboard focus.
					const hadKeyboard = toggle === host.toggles.doc.activeElement;
					toggles.delete(quickFilter);
					toggle.remove();
					if (hadKeyboard) {
						// The keyboard is not left nowhere: it goes to the control of the list, where the quick filter is still found.
						host.controls.querySelector('button')?.focus();
					}
				}
			});
			keyboardFor = undefined;
			if (Array.from(looks.values()).includes('disabled')) {
				unavailable ??= host.words.createDiv({
					cls: UNAVAILABLE_CLASS,
					text: UNAVAILABLE,
					// A name of its own, for the toggles to point at.
					attr: { id: `quick-filters-unavailable-${++reasonsShown}` },
				});
			} else {
				unavailable?.remove();
				unavailable = null;
			}
			for (const [caption, said] of invalid) {
				if (looks.get(caption) !== 'invalid') {
					said.remove();
					invalid.delete(caption);
				}
			}
			for (const [{ caption }, toggle] of toggles) {
				const look = looks.get(caption) ?? 'off';
				toggle.setAttribute('aria-pressed', String(look === 'on'));
				say(toggle, 'aria-busy', look === 'applying' && 'true');
				// Not the `disabled` of a button, which would take the toggle out of the reach of the keyboard.
				say(toggle, 'aria-disabled', !canSwitch(look) && 'true');
				if (look === 'invalid' && !invalid.has(caption)) {
					invalid.set(
						caption,
						host.words.createDiv({
							cls: INVALID_CLASS,
							text: invalidSaid(caption, whyInvalid.get(caption) ?? ''),
							attr: { id: `quick-filters-invalid-${++reasonsShown}` },
						}),
					);
				}
				// A toggle that cannot be switched is described by the reason the view gives: whoever gets to it is told why.
				say(toggle, 'aria-describedby', look === 'invalid' ? invalid.get(caption)?.id : unavailable?.id);
			}
			// A toggle grows by its mark once it is on: one pressed at the edge of toggles that scroll would be cut there.
			const pressedToggle = pressed && toggles.get(pressed);
			pressedToggle?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
			if (!pressed || !pressedToggle || looks.get(pressed.caption) !== 'applying') {
				pressed = null;
			}
		},
	};
}

/** Some touch hosts send contextmenu on hold, others only send pointer events. */
function pillActions(button: HTMLButtonElement, actions: () => ViewAction[]): void {
	let timer: number | undefined;
	let held = false;
	let startX = 0;
	let startY = 0;
	const cancel = () => {
		if (timer === undefined) return;
		button.win.clearTimeout(timer);
		timer = undefined;
	};
	const open = () => {
		cancel();
		const entries = actions();
		if (entries.length) void showActions(entries, button);
	};
	button.addEventListener('pointerdown', (event) => {
		cancel();
		held = false;
		if (event.pointerType !== 'touch' || !event.isPrimary) return;
		startX = event.clientX;
		startY = event.clientY;
		timer = button.win.setTimeout(() => {
			held = true;
			open();
		}, 500);
	});
	button.addEventListener('pointermove', (event) => {
		if (timer !== undefined && Math.hypot(event.clientX - startX, event.clientY - startY) > 10) cancel();
	});
	button.addEventListener('pointercancel', cancel);
	button.addEventListener('pointerup', cancel);
	button.addEventListener('contextmenu', (event) => {
		event.preventDefault();
		event.stopPropagation();
		if (held) return;
		held = timer !== undefined;
		open();
	});
	button.addEventListener('keydown', (event) => {
		if (event.key !== 'ContextMenu' && !(event.shiftKey && event.key === 'F10')) return;
		event.preventDefault();
		event.stopPropagation();
		open();
	});
	// A synthetic tap at the end of a hold must not switch the filter.
	button.addEventListener('click', (event) => {
		if (held && event.detail > 0) event.stopImmediatePropagation();
	}, true);
}

/** The caption of the quick filter each toggle on screen was drawn for. */
const captions = new WeakMap<Element, string>();

/** The caption of the quick filter whose toggle in a host has the keyboard, when one of them has it. */
function captionWithKeyboard(host: ToggleHost): string | undefined {
	// The host may be in a window of its own, which has its own keyboard focus.
	const active = host.toggles.doc.activeElement;
	return active && host.toggles.contains(active) ? captions.get(active) : undefined;
}

/** How many times a view has started saying why quick filters are unavailable in it, or why one is invalid, wherever it is on screen. */
let reasonsShown = 0;

/** Has an element say something about itself to assistive technology, or nothing when there is nothing to say. */
function say(element: HTMLElement, attribute: string, value: string | false | undefined): void {
	if (value) {
		element.setAttribute(attribute, value);
	} else {
		element.removeAttribute(attribute);
	}
}
