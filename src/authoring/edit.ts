import { Notice } from 'obsidian';
import { withCriteriaCopied } from '../definitions/writer';
import { change, WHY_NOT_CHANGED, type BaseToChange } from './change';
import type { Edit } from './edits';

/** What the action that starts editing a quick filter is called, in the actions of its row. */
export const EDIT = 'Edit';

/** What is said when editing changed nothing, for each reason the file of the base was left as it is. */
const NOT_COPIED = {
	'view-gone': 'Nothing was changed: the base no longer has this view.',
	'not-defined': 'Nothing was changed: the base no longer defines this quick filter.',
	unreadable: `Nothing was changed: ${WHY_NOT_CHANGED.unreadable}`,
	unsaved: `Nothing was changed: ${WHY_NOT_CHANGED.unsaved}`,
};

/**
 * Starts editing a quick filter in a view of a base: has the file of the base written, once, with
 * a copy of the criteria of the quick filter as one more condition the view requires. The quick
 * filter itself is not touched. Answers with the edit that is then in progress; with nothing when
 * the base could not be changed so, which is said in a notice.
 */
export async function editByCopy(base: BaseToChange, viewName: string, caption: string): Promise<Edit | null> {
	const outcome = await change(base, (held) => withCriteriaCopied(held, { view: viewName, caption }));
	if ('refused' in outcome) {
		new Notice(NOT_COPIED[outcome.refused]);
		return null;
	}
	return { caption: outcome.caption, at: outcome.at, before: outcome.before };
}
