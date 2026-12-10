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
	/** The files the base's and the view's own filters let through. */
	results: Map<TFile, unknown>;
	/** The header of the place, which holds its toolbar. */
	viewHeaderEl: HTMLElement;
	/** The element the view is drawn in, below the header. */
	viewContainerEl: HTMLElement;
	/** Tells with "view-changed" that the place shows another view, another base, or none. */
	events: Events;
	/** The step that applies the search box, before the notes are sorted. */
	applySearchQuery: unknown;
}

export interface BasesQuery {
	/** The file of the base; a base written in a note has none. */
	file?: TFile;
}
