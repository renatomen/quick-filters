import { Notice } from 'obsidian';
import { withCopyDiscarded, withCriteriaCopied } from '../definitions/changes';
import { changeInMemory, WHY_NOT_CHANGED, type BaseToChange } from './change';
import type { Edit } from './edits';

/** Explicit conversion into live view conditions, separate from Edit. */
export const COPY_TO_VIEW = 'Copy to view filter';

/** What is said when editing changed nothing, for each reason the base was left as it is. */
const NOT_COPIED = {
	'view-gone': 'Nothing was changed: the base no longer has this view.',
	'not-defined': 'Nothing was changed: the base no longer defines this quick filter.',
	'not-open': `Nothing was changed: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was changed: ${WHY_NOT_CHANGED['not-saved']}`,
};

/** What is said when discarding changed nothing, for each reason the base was left as it is. */
const NOT_DISCARDED = {
	'view-gone': 'Nothing was changed: the base no longer has this view. The edit is over.',
	'copy-gone': 'Nothing was changed: the filter of this view no longer has a condition where the copy was put. The edit is over.',
	'not-open': `Nothing was changed: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was changed: ${WHY_NOT_CHANGED['not-saved']}`,
};

/**
 * Starts editing a quick filter in a view of a base: changes the base Bases holds in memory, for
 * Bases to save, with a copy of the criteria of the quick filter as one more condition the view
 * requires. The quick filter itself is not touched. Answers with the edit that is then in progress; with nothing when
 * the base could not be changed so, which is said in a notice.
 */
export async function editByCopy(base: BaseToChange, viewName: string, caption: string): Promise<Edit | null> {
	const outcome = await changeInMemory(base, (held) => withCriteriaCopied(held, { view: viewName, caption }));
	if ('refused' in outcome) {
		new Notice(NOT_COPIED[outcome.refused]);
		return null;
	}
	return { caption: outcome.caption, at: outcome.at, before: outcome.before };
}

/**
 * Discards the copy of a quick filter that is being edited in a view of a base: changes the base
 * Bases holds in memory, for Bases to save, without the condition where the copy was put, whatever
 * it was changed to. The quick filter itself is not touched. When the base could not be changed so, why is said
 * in a notice.
 *
 * Answers whether the edit is over: it is once the copy is taken out, and also when the view has
 * no condition any more where the copy was put, or is gone: then there is nothing left to tell as
 * the copy, and an edit that went on could never be ended.
 */
export async function discardCopy(base: BaseToChange, viewName: string, edit: Edit): Promise<boolean> {
	const outcome = await changeInMemory(base, (held) => withCopyDiscarded(held, { view: viewName, at: edit.at, before: edit.before }));
	if ('refused' in outcome) {
		new Notice(NOT_DISCARDED[outcome.refused]);
		return outcome.refused === 'view-gone' || outcome.refused === 'copy-gone';
	}
	return true;
}
