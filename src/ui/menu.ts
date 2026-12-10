import { Menu, setIcon } from 'obsidian';
import type { ToggleHost } from '../bases/toolbar-host';

/** What the button of the actions is called, to assistive technology and to whoever rests the pointer on it. */
const ACTIONS_NAME = 'Quick filter actions';

const ACTIONS_CLASS = 'quick-filters-actions-button';

/** Something that can be done about the quick filters of a view as a whole. */
export interface ViewAction {
	/** What the action is called in the menu. */
	title: string;
	/** The name of the icon drawn in front of it. */
	icon: string;
	take(): void;
}

/**
 * Draws the button of the actions of a view, in place of the one the host held, after whatever
 * else the host holds: a button in the toolbar of the view, which opens one of Obsidian's own menus
 * with the actions given. The menu is worked by pointer, and by keyboard as every menu of Obsidian is.
 *
 * When the button the host held had the keyboard, the one drawn has it afterwards.
 */
export function drawActionsControl(host: ToggleHost, actions: ViewAction[]): void {
	const held = host.controls.querySelector<HTMLElement>(`.${ACTIONS_CLASS}`);
	// The host may be in a window of its own, which has its own keyboard focus.
	const hadKeyboard = !!held && held === host.controls.doc.activeElement;
	held?.remove();
	const button = host.controls.createEl('button', {
		cls: ['clickable-icon', ACTIONS_CLASS],
		attr: { 'aria-label': ACTIONS_NAME, 'aria-haspopup': 'menu' },
	});
	setIcon(button, 'more-horizontal');
	button.addEventListener('click', () => {
		const menu = new Menu();
		for (const action of actions) {
			menu.addItem((item) =>
				item
					.setTitle(action.title)
					.setIcon(action.icon)
					.onClick(() => action.take()),
			);
		}
		// Under the button, in the window the button is in.
		const { left, bottom } = button.getBoundingClientRect();
		menu.showAtPosition({ x: left, y: bottom }, button.doc);
	});
	if (hadKeyboard) {
		button.focus();
	}
}
