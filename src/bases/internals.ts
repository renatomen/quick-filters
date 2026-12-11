import type { Events, TFile } from 'obsidian';

/**
 * The undocumented parts of Bases this plugin relies on, under the names Obsidian 1.15.1
 * gives them. How each was found is recorded in docs/research/bases-characterization.md.
 * Nothing outside this folder names any of them.
 */

/** What runs one place a base is shown at: a tab of its own, an embed, or a base written in a note. */
export interface BasesController {
	/** The name of the view on screen; empty while there is none. */
	viewName: string;
	/** The parsed base, replaced whenever its file changes; null while there is none. */
	query: BasesQuery | null;
	/** The files the base's and the view's own filters let through, each with its entry. */
	results: BasesResults;
	/** The header of the place, which holds its toolbar. */
	viewHeaderEl: HTMLElement;
	/** The element the view is drawn in, below the header. */
	viewContainerEl: HTMLElement;
	/** Tells with "view-changed" that the place shows another view, another base, or none. */
	events: Events;
	/** Has the place work out what to show again, shortly. */
	requestNotifyView: () => void;
	/** The view on screen, replaced by a new object when its layout changes; null while there is none. */
	view: BasesLiveView | null;
	/**
	 * What `this` stands for in the base. For a base in a note, the note that holds it: Bases makes
	 * the controller with it. For a base in a tab of its own, the file in front, which says nothing of the place.
	 */
	currentFile: TFile | null;
}

/**
 * The results of a place: a map from each file to its entry, and the same object for as long as
 * its controller lives. Only the way Bases takes the entries out of it is named here.
 */
export interface BasesResults {
	/**
	 * Hands out the entries. It is the method every map has. Bases calls it each time it works out
	 * what to show, and makes everything else of what it gets: the count of results in the toolbar,
	 * then what the search box leaves, sorted, cut to the view's limit, grouped and summarised.
	 */
	values: () => IterableIterator<BasesEntry>;
}

/** The view of a place: an object of Obsidian's view class for bases. */
export interface BasesLiveView {
	/**
	 * What the view is to show. Its `data` is the entries Bases took out of the results, without
	 * those the search box leaves out, sorted and cut to the view's limit. Bases sets it each time it
	 * has worked out what to show.
	 */
	data: { data: BasesEntry[] };
	/** Draws what `data` holds. Bases calls it right after setting `data`. It is a method of the class. */
	onDataUpdated: (...rest: unknown[]) => unknown;
}

/**
 * The view of a tab that shows a base: Obsidian's view of a file kept as text, which holds what
 * the file is to hold and writes it a moment after it changes.
 */
export interface BasesTabView {
	/** What runs the base the tab shows. */
	controller?: BasesController;
	/**
	 * Whether the view holds a change it has not started to write to the file. Set when Bases
	 * changes the base itself, as its filter editor does, and cleared about two seconds later, when
	 * the view starts to write: before the file is written, not after.
	 */
	dirty?: boolean;
	/** The writing of the file that is under way; null while none is. The file holds the change only once this is over. */
	savePromise?: Promise<unknown> | null;
}

/** One file a base lists, with everything an expression is evaluated against. */
export type BasesEntry = object;

export interface BasesQuery {
	/** The file of the base; a base written in a note has none. */
	file?: TFile;
}

/** The class of a parsed base, reached as the constructor of a query. Its parser also reads criteria on their own. */
export interface BasesQueryClass {
	/**
	 * Parses what a base file holds. Given only `filters`, the filter it returns stands for those
	 * criteria: one expression as text, or a group of conditions as a base file writes one.
	 */
	parse: (base: { filters: string | Record<string, unknown> }) => { filters: BasesFilter };
}

export interface BasesFilter {
	/** Whether the file of an entry meets the filter. */
	test: (entry: BasesEntry) => boolean;
	/**
	 * Whether Bases could not read the criteria the filter stands for, or one condition among them.
	 * Such a filter is met by no file, and says nothing else of it: `test` does not throw.
	 */
	hasError: () => boolean;
}
