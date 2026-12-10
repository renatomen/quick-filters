import type { ToggleHost } from '../bases/toolbar-host';

const EDITING_CLASS = 'quick-filters-editing';
const SAVE_CLASS = 'quick-filters-editing-save';

/** What the button that saves the copy over the quick filter it is a copy of is called. */
export const SAVE_OVER = 'Save over';

/** What can be done about a quick filter that is being edited in a view, from where the view says so. */
export interface EditingActions {
	/** Saves the copy, as it is in the filter of the view now, over the quick filter. */
	saveOver(): void;
}

/** A quick filter that is being edited in a view, by its caption, and what can be done about it there. */
export interface Editing {
	caption: string;
	actions: EditingActions;
}

/**
 * Has a view say, in the line of words under its header, that a quick filter is being edited in
 * it, in place of what the host said of an edit before: the words "Editing" and the caption, and
 * a button for what can be done about it. With no edit the view says nothing of the kind.
 *
 * When a button the host held had the keyboard, the same button has it afterwards; when the view
 * says nothing any more, the control of the list of the view has it, so that it is not left nowhere.
 */
export function drawEditing(host: ToggleHost, edit: Editing | null): void {
	const held = host.words.querySelector(`.${EDITING_CLASS}`);
	// The host may be in a window of its own, which has its own keyboard focus.
	const active = host.words.doc.activeElement;
	const keyboardOn = held && active && held.contains(active) ? [SAVE_CLASS].find((button) => active.classList.contains(button)) : undefined;
	held?.remove();
	if (edit === null) {
		if (keyboardOn) {
			host.controls.querySelector('button')?.focus();
		}
		return;
	}
	const words = `Editing ${edit.caption}`;
	// A group, named by what it says: the buttons are told to be about this quick filter.
	const editing = createDiv({ cls: EDITING_CLASS, attr: { role: 'group', 'aria-label': words } });
	// In front of whatever else the view says: this is about what its filter holds right now.
	host.words.prepend(editing);
	editing.createSpan({ cls: 'quick-filters-editing-words', text: words });
	const save = editing.createEl('button', { cls: SAVE_CLASS, text: SAVE_OVER });
	save.addEventListener('click', () => edit.actions.saveOver());
	if (keyboardOn) {
		editing.querySelector<HTMLElement>(`.${keyboardOn}`)?.focus();
	}
}
