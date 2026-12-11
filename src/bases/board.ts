import type { BasesEntryGroup } from 'obsidian';
import type { BasesBoard, BasesController, BasesEntry, BasesViewResultClass } from './internals';

/**
 * Keeps narrowing out of the order of columns a board saves.
 *
 * A board (Bases' `kanban` view) with no order of groups of its own makes one column for each group
 * of the entries it is given, sorted by their value; quick filters give it fewer entries, so it shows
 * fewer columns. Hiding or moving a column saves, as the view's order of groups, the columns on
 * screen: the groups narrowing kept out would be left out of that order, and once the board is no
 * longer narrowed it would show only the groups in it, the others gone from it. That would make
 * switching change the base (R5). Bases 1.15.1 saves the order of a board from the entries it was
 * given in these two steps only (`hideColumn`, `moveColumn` of its board); its menu of groups, and a
 * board that has an order of its own, save the groups of that order, which narrowing does not touch.
 *
 * So, while a place is narrowed and its board has no order of its own, both steps work on every
 * column the board would show without narrowing: the columns on screen, with each group narrowing
 * kept out put back where it stands among them, as Bases' own menu of groups keeps the groups it
 * does not show. A column the user hid stays hidden, and a column moved goes where it was put among
 * those on screen. The board then has an order of its own that lists every other group, and shows
 * each of them, the ones that are empty under narrowing too, as Bases shows a board in an order of its own.
 */

/** What a board does in the two steps, before the plugin put its own in their place. */
interface Kept {
	hide: BasesBoard['hideColumn'];
	move: BasesBoard['moveColumn'];
	/** What the board object itself held in their place, when it held anything: steps of another plugin. */
	replacedHide?: BasesBoard['hideColumn'];
	replacedMove?: BasesBoard['moveColumn'];
	/** The steps put in their place. */
	stepHide: BasesBoard['hideColumn'];
	stepMove: BasesBoard['moveColumn'];
}

const boards = new WeakMap<BasesBoard, Kept>();

/**
 * Puts the steps that keep every column on the board a place shows right now, when it shows a board
 * and they are not on it yet. `narrowed` tells whether the place is narrowed at the moment a step runs;
 * while it is not, the board does as Bases makes it.
 */
export function keepColumnsOf(controller: BasesController, narrowed: () => boolean): void {
	const board = boardOf(controller);
	if (!board || boards.has(board)) {
		return;
	}
	const hide = board.hideColumn;
	const move = board.moveColumn;
	const kept: Kept = {
		hide,
		move,
		stepHide(this: BasesBoard, group) {
			const every = narrowed() ? everyColumn(controller, this) : null;
			if (!every) {
				hide.call(this, group);
				return;
			}
			const shown = this.orderedGroups;
			this.orderedGroups = every;
			try {
				hide.call(this, group);
			} finally {
				// Bases draws the board anew once the order is saved; until then it holds the columns it had.
				if (this.orderedGroups === every) {
					this.orderedGroups = shown;
				}
			}
		},
		stepMove(this: BasesBoard, group, to) {
			const every = narrowed() ? everyColumn(controller, this) : null;
			const place = every ? placeOfMove(every, this.orderedGroups, group, to, sameGroup) : null;
			if (!every || place === null) {
				move.call(this, group, to);
				return;
			}
			// Bases moves the column within what it is given and draws it: every column, as the board shows them from now on.
			this.orderedGroups = every;
			move.call(this, group, place);
		},
	};
	if (Object.prototype.hasOwnProperty.call(board, 'hideColumn')) {
		kept.replacedHide = hide;
	}
	if (Object.prototype.hasOwnProperty.call(board, 'moveColumn')) {
		kept.replacedMove = move;
	}
	board.hideColumn = kept.stepHide;
	board.moveColumn = kept.stepMove;
	boards.set(board, kept);
}

/** Takes the steps off the board a place shows right now, where nothing was put on top of them. */
export function stopKeepingColumnsOf(controller: BasesController): void {
	const board = boardOf(controller);
	const kept = board ? boards.get(board) : undefined;
	if (!board || !kept) {
		return;
	}
	boards.delete(board);
	const steps: Partial<BasesBoard> = board;
	if (steps.hideColumn === kept.stepHide) {
		if (kept.replacedHide) {
			steps.hideColumn = kept.replacedHide;
		} else {
			delete steps.hideColumn;
		}
	}
	if (steps.moveColumn === kept.stepMove) {
		if (kept.replacedMove) {
			steps.moveColumn = kept.replacedMove;
		} else {
			delete steps.moveColumn;
		}
	}
}

/** The view of a place as a board, when it is one: told by what is asked of it. */
function boardOf(controller: BasesController): BasesBoard | null {
	const view = controller.view as Partial<BasesBoard> | null;
	return view && typeof view.hideColumn === 'function' && typeof view.moveColumn === 'function' && Array.isArray(view.orderedGroups) ? (view as BasesBoard) : null;
}

/**
 * Every column a narrowed board would show without narrowing, in its order: the columns on screen,
 * with each group narrowing kept out put back where it stands. Null when there is none to put back,
 * when the board has an order of its own, or when the groups cannot be made as Bases makes them.
 */
function everyColumn(controller: BasesController, board: BasesBoard): BasesEntryGroup[] | null {
	const { data } = board;
	if (board.config.groupOrder || !data) {
		return null;
	}
	let groups: BasesEntryGroup[];
	try {
		// Made as Bases makes the board's own, from every entry of the place, past any step put where Bases takes them out.
		const Results = data.constructor as BasesViewResultClass;
		const entries = Array.from(Map.prototype.values.call(controller.results) as IterableIterator<BasesEntry>);
		groups = new Results(data.app, data.config, data.allProperties, entries).groupedData;
	} catch {
		return null;
	}
	if (!Array.isArray(groups)) {
		return null;
	}
	// A board shows the group of entries with no value first, as Bases draws it.
	const all = [...groups.filter((group) => !group.hasKey()), ...groups.filter((group) => group.hasKey())];
	const every = withKeptOut(board.orderedGroups, all, sameGroup);
	return every.length > board.orderedGroups.length ? every : null;
}

/** Whether two groups are of the same value, as Bases tells the columns of a board apart. */
function sameGroup(one: BasesEntryGroup, other: BasesEntryGroup): boolean {
	return one.key && other.key ? one.key.looseEquals(other.key) : one.key === other.key;
}

/**
 * The groups shown, with each group of `all` that is not among them put back where it stands in
 * `all`: right after the group before it there, or first when none is. `all` is in the order the
 * groups would be shown without narrowing.
 */
export function withKeptOut<Group>(shown: readonly Group[], all: readonly Group[], same: (one: Group, other: Group) => boolean): Group[] {
	const every = [...shown];
	all.forEach((group, at) => {
		if (every.some((one) => same(one, group))) {
			return;
		}
		// Each group before it in `all` is in the list by now.
		const previous = all[at - 1];
		const before = previous === undefined ? -1 : every.findIndex((one) => same(one, previous));
		every.splice(before + 1, 0, group);
	});
	return every;
}

/**
 * Where a group lands in `every` when it is moved to place `to` among the groups `shown`, the others
 * keeping their places: right in front of the shown group it is then followed by, or right after
 * the one it then follows. Null when the move is not one among the groups shown.
 */
export function placeOfMove<Group>(every: readonly Group[], shown: readonly Group[], moved: Group, to: number, same: (one: Group, other: Group) => boolean): number | null {
	const from = shown.findIndex((one) => same(one, moved));
	if (from === -1 || to < 0 || to >= shown.length) {
		return null;
	}
	const after = shown.filter((_, at) => at !== from);
	after.splice(to, 0, moved);
	const rest = every.filter((one) => !same(one, moved));
	const next = after[to + 1];
	if (next !== undefined) {
		return rest.findIndex((one) => same(one, next));
	}
	const previous = after[to - 1];
	return previous === undefined ? rest.length : rest.findIndex((one) => same(one, previous)) + 1;
}
