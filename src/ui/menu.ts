import { Menu } from 'obsidian';

/** Something that can be done about the quick filters of a view as a whole, or about one of them. */
export type ViewAction = {
	/** What the action is called in the menu. */
	title: string;
	/** The name of the icon drawn in front of it. */
	icon: string;
	/** Whether it is drawn as Obsidian draws an action that cannot be taken back, such as a delete. */
	warning?: boolean;
	/**
	 * Why the action cannot be taken right now, in words, or nothing when it can. Asked each time
	 * the menu is opened. An action that cannot be taken is shown as one, with the words under it.
	 */
	withheld?(): Promise<string | null>;
} & (
	| { kind?: 'create'; take(): void }
	| { kind: 'remove'; take(): Promise<boolean> }
);

/** What whoever shows a menu of actions is told about it. */
export interface MenuEvents {
	/** Let a list handle actions that change its own rows. */
	take?(action: ViewAction): void;
	/** The menu has gone from the screen, with an action taken or without. */
	hidden?(): void;
}

/**
 * Shows actions in one of Obsidian's own menus, under the button they belong to. The menu is
 * worked by pointer, and by keyboard as every menu of Obsidian is. An action that cannot be taken
 * right now is in the menu all the same, shown as one that cannot be taken, with why in words
 * under it. No menu is shown when the button is gone by the time the reasons are known.
 */
export async function showActions(actions: ViewAction[], button: HTMLElement, events: MenuEvents = {}): Promise<void> {
	const reasons = await Promise.all(actions.map(async (action) => (await action.withheld?.()) ?? null));
	// The view may have been drawn anew while the reasons were asked for: that button has a menu of its own.
	if (!button.isConnected) {
		return;
	}
	const menu = new Menu();
	for (const [at, action] of actions.entries()) {
		const reason = reasons[at] ?? null;
		menu.addItem((item) => {
			item.setTitle(action.title).setIcon(action.icon).setWarning(action.warning === true).setDisabled(reason !== null);
			if (reason === null) {
				item.onClick(() => {
					if (events.take) events.take(action);
					else void action.take();
				});
			}
		});
		if (reason !== null) {
			// An entry of words only, right under the action it is about.
			menu.addItem((item) => item.setTitle(reason).setIsLabel(true));
		}
	}
	menu.onHide(() => events.hidden?.());
	// Under the button, in the window the button is in.
	const { left, bottom } = button.getBoundingClientRect();
	menu.showAtPosition({ x: left, y: bottom }, button.doc);
}
