import type { BasesEntry as PublicBasesEntry, BasesEntryGroup, BasesView, BasesViewConfig, MarkdownSectionInformation, QueryController, TFile } from 'obsidian';
import type { BasesView as BaseTabViewOfTypings } from '@obsidian-typings/obsidian-public-1.15.1';

/**
 * The undocumented parts of Bases this plugin relies on, under the names Obsidian 1.15.1
 * gives them. How each was found is recorded in docs/research/bases-characterization.md.
 * Nothing outside this folder names any of them.
 *
 * Their types come from `@obsidian-typings/obsidian-public-1.15.1`, a package of types only that
 * describes Obsidian 1.15.1 by augmenting the module `obsidian`. Declared here are only what it
 * lacks or has otherwise than Obsidian 1.15.1 does (build log, findings of 2026-12-12). The package
 * types what is there; it does not make it public or stable, so what is checked at run time stays.
 */

declare module '@obsidian-typings/obsidian-public-1.15.1' {
	interface BasesQuery {
		/** The file of the base; a base written in a note has none. The package does not have it. */
		file?: TFile;
		/** The text Bases saves of the base: what it holds, written as YAML. The package does not name it. */
		toString(): string;
	}

	interface ReadViewRenderer {
		/**
		 * Where an element of the note drawn for reading comes from: the text of the note as drawn, and
		 * the lines of the part of it the element is drawn in, counted from 0. Null for an element it did
		 * not draw. The package does not name it; it is what a code block's processor is given.
		 */
		getSectionInfo(el: Element): MarkdownSectionInformation | null;
	}
}

/** What runs one place a base is shown at: a tab of its own, an embed, or a base written in a note. */
export type BasesController = QueryController;

/**
 * The results of a place: a map from each file to its entry, and the same object for as long as
 * its controller lives. Only the way Bases takes the entries out of it is named here. The package
 * has the map, with `values` as a method; it is a property here because the plugin takes it off the
 * map and puts a step of its own in its place. The results of a controller are checked to fit this.
 */
export interface BasesResults {
	/**
	 * Hands out the entries. It is the method every map has. Bases calls it each time it works out
	 * what to show, and makes everything else of what it gets: the count of results in the toolbar,
	 * then what the search box leaves, sorted, cut to the view's limit, grouped and summarised.
	 */
	values: () => IterableIterator<BasesEntry>;
}

/**
 * The view of a place: an object of Obsidian's public view class for bases. Only what the plugin
 * wraps is named here, as a property for the same reason as `values` above; the view of a
 * controller is checked to fit this.
 */
export interface BasesLiveView {
	/**
	 * What the view is to show. Its `data` is the entries Bases took out of the results, without
	 * those the search box leaves out, sorted and cut to the view's limit. Bases sets it each time it
	 * has worked out what to show.
	 */
	data: Pick<BasesView['data'], 'data'>;
	/** Draws what `data` holds. Bases calls it right after setting `data`. It is a method of the class. */
	onDataUpdated: (...rest: unknown[]) => unknown;
}

/**
 * The view of a tab that shows a base: Obsidian's view of a file kept as text, which holds what
 * the file is to hold and writes it two seconds after Bases changes the base there. Its own `save()`
 * writes what it holds at once, and waits for a writing under way first.
 */
export type BasesTabView = BaseTabViewOfTypings;

/** One file a base lists, with everything an expression is evaluated against. */
export type BasesEntry = PublicBasesEntry;

/**
 * The parsed base of a place, which Bases holds in memory and saves to the file a moment after each
 * change made there. Its `unrecognizedData` holds the top-level keys Bases does not know, the
 * section of quick filters among them, and is written back with the base.
 */
export type BasesQuery = NonNullable<BasesController['query']>;

/**
 * Each view of a parsed base, in the order of the base: an object of Obsidian's public
 * `BasesViewConfig`, whose `get` gives a key of the view's entry Bases does not know. The package
 * types them otherwise, as its `BasesSubView`.
 */
export type BasesViewEntries = Pick<BasesViewConfig, 'name' | 'get'>[];

/**
 * A view of a parsed base, as the plugin changes it in place: its name; its filter of its own,
 * parsed, absent when it has none; and the keys of its entry Bases does not know, the view's choices
 * of quick filters among them, absent while there are none. Bases writes each back with the view.
 */
export interface BasesViewEntry {
	name: string;
	filters?: BasesFilter;
	data?: Record<string, unknown>;
}

/**
 * How Bases gives a place its parsed base: when the place is made, after each change made there
 * (the same object), and when the file changes (a new one, only when its text differs). A property
 * here, as `values` is, because the plugin puts a step of its own in its place.
 */
export interface TakesQuery {
	setQuery: (query: BasesQuery | Error) => void;
}

/**
 * The class of a parsed base, reached as the constructor of a query. Its parser also reads criteria
 * on their own. The package has the class without `parse`.
 */
export interface BasesQueryClass {
	/**
	 * Parses what a base file holds. Given only `filters`, the filter it returns stands for those
	 * criteria: one expression as text, or a group of conditions as a base file writes one.
	 */
	parse: (base: { filters: string | Record<string, unknown> }) => { filters: BasesFilter };
}

/**
 * The view of a place laid out as a board (Bases' `kanban`): one column for each group of its
 * entries. The package does not have it. Its methods are properties here, as `values` is above,
 * because the plugin puts steps of its own in their place.
 */
export interface BasesBoard {
	/** The columns on screen, in their order: the groups Bases made of the entries it gave the board. */
	orderedGroups: BasesEntryGroup[];
	/** Takes a column off the board: saves as the order of the view's groups every column on screen but that one. */
	hideColumn: (group: BasesEntryGroup) => void;
	/** Moves a column to a place among the columns on screen, and saves their order as the order of the view's groups. */
	moveColumn: (group: BasesEntryGroup, to: number) => void;
	/** The view's config: its order of groups is absent or null until one is saved, and the board then shows the groups it lists. */
	config: { groupOrder?: unknown };
	/** What the board was last given to show: an object of Bases' class of results of a view, made as `BasesViewResultClass` says. */
	data: (BasesViewResult & { app: unknown; config: unknown; allProperties: unknown }) | null;
}

/** The results of a view, as a board is given them: its entries in groups. */
export interface BasesViewResult {
	/** The groups of the entries, in the order the view's grouping gives them; with no order of groups saved, sorted by their value. */
	readonly groupedData: BasesEntryGroup[];
}

/**
 * Bases' class of results of a view, reached as the constructor of the results a board was given.
 * Bases makes them from the app, the view's config, the properties on show and the entries, which
 * it sorts and cuts to the view's limit in place.
 */
export type BasesViewResultClass = new (app: unknown, config: unknown, allProperties: unknown, entries: BasesEntry[]) => BasesViewResult;

/** A filter Bases has parsed. The package has it with no member. */
export interface BasesFilter {
	/** Whether the file of an entry meets the filter. */
	test: (entry: BasesEntry) => boolean;
	/**
	 * Whether Bases could not read the criteria the filter stands for, or one condition among them.
	 * Such a filter is met by no file, and says nothing else of it: `test` does not throw.
	 */
	hasError: () => boolean;
}
