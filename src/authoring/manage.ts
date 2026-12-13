import { Notice } from 'obsidian';
import { countViewsOffering, readNotOffered } from '../definitions/reader';
import { captionOfAnother, captionTaken, withChoiceAdded, withChoicePinned, withChoiceRemoved, withQuickFilterDeleted, withQuickFilterRenamed } from '../definitions/changes';
import { askCaption, askWhether, askWhich } from '../ui/prompts';
import { changeInMemory, readInMemory, WHY_NOT_CHANGED, type BaseToChange } from './change';
import { NO_CAPTION } from './save-as-quick-filter';

/** What the action that has a view offer one more of the quick filters of its base is called, in the menu of the view. */
export const ADD_TO_VIEW = 'Add quick filter to this view';

/** Why no quick filter can be added to a view: it offers every quick filter its base defines, or the base defines none. */
const NOTHING_TO_ADD = 'This base has no other quick filter to add to this view.';

/** What is said when adding a quick filter to a view changed nothing, for each reason the file of the base was left as it is. */
const NOT_ADDED = {
	'nothing-to-add': `Nothing was added: ${NOTHING_TO_ADD.toLowerCase()}`,
	'view-gone': 'Nothing was added: the base no longer has this view.',
	'not-defined': 'Nothing was added: the base no longer defines this quick filter.',
	'offered-already': 'Nothing was added: this view offers this quick filter already.',
	'not-a-list': 'Nothing was added: the quick filters of this view in the file of its base are not written as a list.',
	'not-open': `Nothing was added: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was added: ${WHY_NOT_CHANGED['not-saved']}`,
};

/**
 * Why no quick filter can be added to a view of a base right now, in words, as far as the base Bases
 * holds in memory tells; nothing when one can.
 */
export function whyNothingToAdd(base: BaseToChange, viewName: string): string | null {
	const held = readInMemory(base);
	if ('refused' in held) {
		return 'This base is no longer open.';
	}
	return readNotOffered(held.base, viewName).length === 0 ? NOTHING_TO_ADD : null;
}

/**
 * Offers the filter chosen on a card, or asks which one when opened from the view menu.
 * Changes the base Bases holds in memory, for Bases to
 * save, with the view offering it, not pinned, after the ones it offers. Then says in a notice that it is in the list
 * of the view: it has no toggle there until it is pinned or switched on.
 *
 * Answers with the caption the file knows the quick filter by; with nothing when none was chosen,
 * or the base could not be changed so, which is said in a notice.
 */
export async function addQuickFilterToView(base: BaseToChange, viewName: string, selected?: string): Promise<string | null> {
	const caption = selected ?? await chooseToAdd(base, viewName);
	if (caption === null) return null;
	const outcome = await changeInMemory(base, (now) => withChoiceAdded(now, { view: viewName, caption }));
	if ('refused' in outcome) {
		new Notice(NOT_ADDED[outcome.refused]);
		return null;
	}
	new Notice(`"${outcome.caption}" is now in the list of quick filters of this view.`);
	return outcome.caption;
}

async function chooseToAdd(base: BaseToChange, viewName: string): Promise<string | null> {
	// What is offered is the base as Bases holds it in memory.
	const held = readInMemory(base);
	if ('refused' in held) {
		new Notice(NOT_ADDED[held.refused]);
		return null;
	}
	const addable = readNotOffered(held.base, viewName).map(({ caption }) => caption);
	if (addable.length === 0) {
		new Notice(NOT_ADDED['nothing-to-add']);
		return null;
	}
	const chosen = await askWhich(base.app, 'Add which quick filter to this view?', addable);
	return chosen === null ? null : addable[chosen] ?? null;
}

/** What the action that renames a quick filter is called, in the actions of its row. */
export const RENAME = 'Rename';

/** What the action that deletes a quick filter is called, in the actions of its row. */
export const DELETE = 'Delete';

/** What the actions that have a view pin a quick filter it offers, and no longer pin it, are called, in the actions of its row. */
export const PIN = 'Pin';
export const UNPIN = 'Unpin';

/** What the action that has a view stop offering a quick filter is called, in the actions of its row. */
export const REMOVE_FROM_VIEW = 'Remove from this view';

/** What is said when renaming changed nothing, for each reason the file of the base was left as it is. */
const NOT_RENAMED = {
	'no-caption': `Nothing was renamed: ${NO_CAPTION.toLowerCase()}`,
	'not-defined': 'Nothing was renamed: the base no longer defines this quick filter.',
	'same-caption': 'Nothing was renamed: the quick filter has this caption already.',
	'caption-taken': 'Nothing was renamed: the base has another quick filter with this caption.',
	'not-open': `Nothing was renamed: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was renamed: ${WHY_NOT_CHANGED['not-saved']}`,
};

/** A quick filter as it was renamed: the caption the file of its base knew it by, and the one it knows it by now. */
export interface RenamedTo {
	from: string;
	to: string;
}

/**
 * Renames a quick filter of a base: asks for the caption, with the present one filled in, and
 * changes the base Bases holds in memory, for Bases to save, with the quick filter under the new
 * caption where the base defines it and in every view that offers it.
 *
 * No caption, and the caption of another quick filter of the base, whatever its capitals, are
 * refused as they are typed, with why said under the box; its own caption with other capitals is
 * taken. The change refuses them again in the base as it is when it is made.
 *
 * Answers with the two captions; with nothing when the caption was not given, or the base could
 * not be changed so, which is said in a notice.
 */
export async function renameQuickFilter(base: BaseToChange, caption: string): Promise<RenamedTo | null> {
	// What is said about a caption is said of the base as Bases holds it in memory.
	const held = readInMemory(base);
	if ('refused' in held) {
		new Notice(NOT_RENAMED[held.refused]);
		return null;
	}
	const to = await askCaption(
		base.app,
		'Rename quick filter',
		(typed) => {
			if (typed.trim() === '') {
				return { words: NO_CAPTION, refuses: true };
			}
			const other = captionOfAnother(held.base, caption, typed);
			return other === undefined ? null : { words: `This base has another quick filter "${other}".`, refuses: true };
		},
		caption,
	);
	if (to === null) {
		return null;
	}
	const outcome = await changeInMemory(base, (held) => withQuickFilterRenamed(held, { caption, to }));
	if ('refused' in outcome) {
		new Notice(NOT_RENAMED[outcome.refused]);
		return null;
	}
	return { from: outcome.from, to: outcome.to };
}

/** What is said when pinning or unpinning a quick filter changed nothing, for each reason the file of the base was left as it is. */
const NOT_PINNED = (caption: string, pinned: boolean) => ({
	'view-gone': 'Nothing was changed: the base no longer has this view.',
	'not-offered': 'Nothing was changed: this view no longer offers this quick filter.',
	'as-asked': pinned ? `Nothing was changed: this view pins "${caption}" already.` : `Nothing was changed: this view does not pin "${caption}".`,
	'not-open': `Nothing was changed: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was changed: ${WHY_NOT_CHANGED['not-saved']}`,
});

/**
 * Has a view of a base pin a quick filter it offers, so that the view keeps a toggle for it, or no
 * longer pin it, so that it is in the list of the view only: changes the base Bases holds in memory,
 * for Bases to save, with the choice the view makes of it saying so. Nothing is asked. Answers
 * whether the base was changed; when it was not, why is said in a notice.
 */
export async function pinQuickFilter(base: BaseToChange, viewName: string, caption: string, pinned: boolean): Promise<boolean> {
	const outcome = await changeInMemory(base, (held) => withChoicePinned(held, { view: viewName, caption, pinned }));
	if ('refused' in outcome) {
		new Notice(NOT_PINNED(caption, pinned)[outcome.refused]);
		return false;
	}
	return true;
}

/** What is said when removing a quick filter from a view changed nothing, for each reason the file of the base was left as it is. */
const NOT_REMOVED = {
	'view-gone': 'Nothing was removed: the base no longer has this view.',
	'not-offered': 'Nothing was removed: this view no longer offers this quick filter.',
	'not-open': `Nothing was removed: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was removed: ${WHY_NOT_CHANGED['not-saved']}`,
};

/**
 * Removes a quick filter from a view of a base: changes the base Bases holds in memory, for Bases to
 * save, with the view no longer offering it. Nothing is asked: the quick filter stays defined, and
 * offered by the other views, and can be added to the view again. Answers whether the base was
 * changed; when it was not, why is said in a notice.
 */
export async function removeQuickFilterFromView(base: BaseToChange, viewName: string, caption: string): Promise<boolean> {
	const outcome = await changeInMemory(base, (held) => withChoiceRemoved(held, { view: viewName, caption }));
	if ('refused' in outcome) {
		new Notice(NOT_REMOVED[outcome.refused]);
		return false;
	}
	return true;
}

/** What is said when deleting changed nothing, for each reason the file of the base was left as it is. */
const NOT_DELETED = {
	'not-defined': 'Nothing was deleted: the base no longer defines this quick filter.',
	'not-open': `Nothing was deleted: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was deleted: ${WHY_NOT_CHANGED['not-saved']}`,
};

/** How many views of a base offer a quick filter, in words, and what deleting it does to them. */
function offeredBy(views: number): string {
	if (views === 0) {
		return 'No view offers it.';
	}
	return `${views} ${views === 1 ? 'view offers' : 'views offer'} it, and will no longer.`;
}

/**
 * Deletes a quick filter of a base: asks first, naming it and saying how many views of the base
 * offer it, with the keyboard on the button that does not delete; on a yes, changes the base Bases
 * holds in memory, for Bases to save, without the quick filter, where the base defines it and in
 * every view that offers it.
 *
 * Answers with the caption the file knew the quick filter by; with nothing when the question was
 * not answered with a yes, or the base could not be changed so, which is said in a notice.
 */
export async function deleteQuickFilter(base: BaseToChange, caption: string): Promise<string | null> {
	// What is asked about is the base as Bases holds it in memory.
	const held = readInMemory(base);
	if ('refused' in held) {
		new Notice(NOT_DELETED[held.refused]);
		return null;
	}
	if (captionTaken(held.base, caption) === undefined) {
		new Notice(NOT_DELETED['not-defined']);
		return null;
	}
	const sure = await askWhether(base.app, {
		title: 'Delete quick filter?',
		words: `Delete the quick filter "${caption}" from this base? ${offeredBy(countViewsOffering(held.base, caption))} It stops narrowing every view it is switched on in.`,
		yes: DELETE,
	});
	if (!sure) {
		return null;
	}
	const outcome = await changeInMemory(base, (now) => withQuickFilterDeleted(now, { caption }));
	if ('refused' in outcome) {
		new Notice(NOT_DELETED[outcome.refused]);
		return null;
	}
	return outcome.caption;
}
