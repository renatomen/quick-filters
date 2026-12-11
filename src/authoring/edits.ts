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
 * The edits in progress, each by the key of its base (the path of a base file; for a base written in
 * a note, the key of its place) and the name of its view. They are kept
 * here and nowhere else: not in the base, not on the device. They are gone when the plugin is.
 */
export class Edits {
	/** By the key of the base, and then by the name of the view. */
	private readonly inProgress = new Map<string, Map<string, Edit>>();

	/** The edit in progress in a view of a base, when there is one. */
	of(base: string, view: string): Edit | undefined {
		return this.inProgress.get(base)?.get(view);
	}

	/** Remembers that a quick filter is being edited in a view of a base, in place of what was remembered for the view. */
	begin(base: string, view: string, edit: Edit): void {
		const ofBase = this.inProgress.get(base) ?? new Map<string, Edit>();
		this.inProgress.set(base, ofBase.set(view, edit));
	}

	/** Forgets the edit in progress in a view of a base: it is over. */
	end(base: string, view: string): void {
		this.inProgress.get(base)?.delete(view);
	}

	/**
	 * Something of the filter of a view was saved as a quick filter, and has left the view: the
	 * whole filter (`null`), or the condition at that place among the ones the filter required. An
	 * edit in progress in the view is over when its copy has left the view so; it goes on, with its
	 * copy one place earlier, when a condition in front of the copy has.
	 */
	saved(base: string, view: string, condition: number | null): void {
		const edit = this.of(base, view);
		if (!edit) {
			return;
		}
		if (condition === null || condition === edit.at) {
			this.end(base, view);
		} else if (condition < edit.at) {
			this.begin(base, view, { ...edit, at: edit.at - 1 });
		}
	}

	/** A quick filter of a base was renamed: the edits of it, in whichever views of the base, are known by its new caption from now on. */
	renamed(base: string, from: string, to: string): void {
		for (const [view, edit] of this.inProgress.get(base) ?? []) {
			if (edit.caption === from) {
				this.begin(base, view, { ...edit, caption: to });
			}
		}
	}

	/**
	 * A quick filter of a base was deleted: the edits of it, in whichever views of the base, are
	 * over. Their copies stay in the filters of their views, as filters like any other.
	 */
	forgotten(base: string, caption: string): void {
		for (const [view, edit] of this.inProgress.get(base) ?? []) {
			if (edit.caption === caption) {
				this.end(base, view);
			}
		}
	}

	/** A file was renamed or moved: the edits of a base of the old path are known by the new path from now on. */
	moved(from: string, to: string): void {
		const ofBase = this.inProgress.get(from);
		if (ofBase) {
			this.inProgress.delete(from);
			this.inProgress.set(to, ofBase);
		}
	}

	/** A file was deleted: the edits of a base of that path are over. */
	deleted(base: string): void {
		this.inProgress.delete(base);
	}
}
