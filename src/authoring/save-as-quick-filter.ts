import { Notice } from 'obsidian';
import { filterOnOneLine, readViewFilter } from '../definitions/reader';
import { captionTaken, savableOf, withFilterSaved, type Refusal } from '../definitions/writer';
import { askCaption, askWhether, askWhich } from '../ui/prompts';
import { changeInMemory, readInMemory, WHY_NOT_CHANGED, type BaseToChange, type NotChangedInMemory } from './change';

/** What the action is called, in the menu of a view and on the dialog that asks for the caption. */
export const SAVE_FILTER = 'Save filter as quick filter';

/** What the whole filter of a view is called where it is asked what of the filter to save. */
const WHOLE_FILTER = 'The whole filter';

/** What the dialog that asks for the caption is called when a copy that is being edited is saved over its quick filter. */
const SAVE_OVER_QUICK_FILTER = 'Save over quick filter';

/** What the box of the list that asks what of the filter to save says while nothing is typed in it. */
const WHAT_TO_SAVE = 'Save which part of the filter?';

/** What the dialog says of a caption with nothing in it. */
export const NO_CAPTION = 'A quick filter needs a caption.';

/** What is said when nothing was saved, for each reason the file of the base was left as it is. */
const REFUSALS: Record<Refusal | NotChangedInMemory, string> = {
	'no-caption': 'Nothing was saved: a quick filter needs a caption.',
	'view-gone': 'Nothing was saved: the base no longer has this view.',
	'no-filter': 'Nothing was saved: this view has no filter of its own.',
	'filter-changed': 'Nothing was saved: the filter of this view has changed. Try again.',
	'caption-taken': 'Nothing was saved: the base already has a quick filter with this caption.',
	'not-a-list': 'Nothing was saved: the quick filters in the file of this base are not written as a list.',
	unreadable: `Nothing was saved: ${WHY_NOT_CHANGED.unreadable}`,
	'not-open': `Nothing was saved: ${WHY_NOT_CHANGED['not-open']}`,
	'not-saved': `Nothing was saved: ${WHY_NOT_CHANGED['not-saved']}`,
};

/** Why nothing is saved in a view where quick filters are unavailable: the quick filter made of its filter could not narrow it. */
export const NOT_WHILE_UNAVAILABLE = 'Quick filters are unavailable in this view.';

/** A quick filter that is being edited in the view, over which its copy is saved. */
export interface Over {
	/** The caption of the quick filter. */
	caption: string;
	/** Where the copy was put: which of the conditions the filter of the view requires, counted from 0. */
	at: number;
}

/** What saving made. */
export interface SavedAs {
	/** The caption the file knows the quick filter by. */
	caption: string;
	/** What of the filter of the view was saved, and has left the view: the condition at this place, counted from 0, or the whole filter (`null`). */
	condition: number | null;
}

/**
 * Why the filter of a view of a base cannot be saved as a quick filter right now, in words, as far
 * as the base Bases holds in memory tells: the view has no filter of its own that asks anything. The
 * filter of the base itself is not the filter of a view. Nothing when there is something to save.
 */
export function whyNothingToSave(target: BaseToChange, viewName: string): string | null {
	const held = readInMemory(target);
	if ('refused' in held) {
		return 'This base is no longer open.';
	}
	return savableOf(readViewFilter(held.base, viewName)).length === 0 ? 'This view has no filter of its own.' : null;
}

/**
 * Saves the filter a view of a base has of its own as a quick filter: reads the filter from the
 * base Bases holds in memory, asks for a caption, and changes the base there, in every place that
 * shows it, for Bases to save, once. What is saved is what the base holds for the view, not what the
 * view shows, which quick filters may be narrowing: narrowing never reaches the base in memory.
 *
 * A filter that requires all of several conditions can be saved whole or one condition at a time,
 * the others staying on the view: then it is asked first which, each condition written on one
 * line. Any other filter is saved whole, and nothing is asked but the caption.
 *
 * A caption the base already has a quick filter with, whatever its capitals, is said to be taken
 * as it is typed, and can be saved all the same: then it is asked, naming that quick filter,
 * whether to replace it, and nothing is saved on anything but a yes.
 *
 * Saving over a quick filter that is being edited in the view is the same, with two things filled
 * in: the dialog starts with the caption of that quick filter, and where it is asked what of the
 * filter to save, the condition where the copy was put comes first, when the filter still has it.
 *
 * Answers with the caption the file then knows the quick filter by, and with what of the filter
 * was saved; with nothing when nothing was saved, because what asked was dismissed, or because the
 * base is no longer as it was read, or because Bases did not save the change. Then why is said in a
 * notice.
 */
export async function saveFilterAsQuickFilter(target: BaseToChange, viewName: string, over?: Over): Promise<SavedAs | null> {
	const { app } = target;
	// What is asked about is the base as Bases holds it in memory, with what its own editor changed.
	const held = readInMemory(target);
	if ('refused' in held) {
		new Notice(REFUSALS[held.refused]);
		return null;
	}
	const { base } = held;
	const filter = readViewFilter(base, viewName);
	const savable = savableOf(filter);
	if (savable.length === 0) {
		new Notice(REFUSALS['no-filter']);
		return null;
	}
	let condition: number | null = null;
	if (savable.length > 1) {
		// The copy that is saved over its quick filter comes first: it is what the list starts on.
		const listed = [...savable.filter((part) => part.condition === over?.at), ...savable.filter((part) => part.condition !== over?.at)];
		const choices = listed.map((part) => (part.condition === null ? WHOLE_FILTER : filterOnOneLine(part.criteria)));
		const chosen = await askWhich(app, WHAT_TO_SAVE, choices);
		const part = chosen === null ? undefined : listed[chosen];
		if (!part) {
			return null;
		}
		condition = part.condition;
	}
	const caption = await askCaption(
		app,
		over ? SAVE_OVER_QUICK_FILTER : SAVE_FILTER,
		(typed) => {
			if (typed.trim() === '') {
				return { words: NO_CAPTION, refuses: true };
			}
			const taken = captionTaken(base, typed);
			return taken === undefined ? null : { words: `This base already has a quick filter "${taken}". Saving asks before it replaces it.`, refuses: false };
		},
		over?.caption,
	);
	if (caption === null) {
		return null;
	}
	// A quick filter is replaced only on a yes that names it. The writer refuses one it was not told to replace.
	const taken = captionTaken(base, caption);
	const replace =
		taken !== undefined &&
		(await askWhether(app, {
			title: 'Replace quick filter?',
			words: `This base already has a quick filter "${taken}". Replace it? Every view that offers "${taken}" will then filter by what is saved now.`,
			yes: 'Replace',
		}));
	if (taken !== undefined && !replace) {
		return null;
	}
	const request = { view: viewName, caption, filter, ...(condition === null ? {} : { condition }), ...(replace ? { replace } : {}) };
	const outcome = await changeInMemory(target, (now) => withFilterSaved(now, request));
	if ('refused' in outcome) {
		new Notice(REFUSALS[outcome.refused]);
		return null;
	}
	return { caption: outcome.caption, condition };
}
