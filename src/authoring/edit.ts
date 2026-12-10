import { Notice, type App, type TFile } from 'obsidian';
import { withCriteriaCopied } from '../definitions/writer';
import { change } from './change';

/** What the action that starts editing a quick filter is called, in the actions of its row. */
export const EDIT = 'Edit';

/**
 * A quick filter that is being edited in a view: a copy of its criteria is in the filter of the
 * view, to be changed there with Bases' own editor, and then saved over the quick filter or
 * discarded.
 */
export interface Edit {
	/** The caption of the quick filter. */
	caption: string;
	/** Where the copy was put: which of the conditions the filter of the view then required, counted from 0. */
	at: number;
	/** The filter the view had of its own before the copy was put in, as the file held it; undefined when it had none. */
	before: unknown;
}

/**
 * The edits in progress, each by the path of its base and the name of its view. They are kept
 * here and nowhere else: not in the base, not on the device. They are gone when the plugin is.
 */
export class Edits {
	private readonly inProgress = new Map<string, Edit>();

	/** The edit in progress in a view of a base, when there is one. */
	of(base: string, view: string): Edit | undefined {
		return this.inProgress.get(keyOf(base, view));
	}

	/** Remembers that a quick filter is being edited in a view of a base, in place of what was remembered for the view. */
	begin(base: string, view: string, edit: Edit): void {
		this.inProgress.set(keyOf(base, view), edit);
	}
}

function keyOf(base: string, view: string): string {
	return JSON.stringify([base, view]);
}

/** What is said when editing changed nothing, for each reason the file of the base was left as it is. */
const NOT_COPIED = {
	'view-gone': 'Nothing was changed: the base no longer has this view.',
	'not-defined': 'Nothing was changed: the base no longer defines this quick filter.',
	unreadable: 'Nothing was changed: the file of this base cannot be read.',
};

/**
 * Starts editing a quick filter in a view of a base: has the file of the base written, once, with
 * a copy of the criteria of the quick filter as one more condition the view requires. The quick
 * filter itself is not touched. Answers with the edit that is then in progress; with nothing when
 * the base could not be changed so, which is said in a notice.
 */
export async function editByCopy(app: App, baseFile: TFile, viewName: string, caption: string): Promise<Edit | null> {
	const outcome = await change(app, baseFile, (base) => withCriteriaCopied(base, { view: viewName, caption }));
	if ('refused' in outcome) {
		new Notice(NOT_COPIED[outcome.refused]);
		return null;
	}
	return { caption: outcome.caption, at: outcome.at, before: outcome.before };
}
