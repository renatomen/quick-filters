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
