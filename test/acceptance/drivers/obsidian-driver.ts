/** A quick filter as a base defines it: a caption and the criteria a note must meet. */
export interface QuickFilterDefinition {
	caption: string;
	criteria: string;
}

/** What a new base holds. */
export interface BaseDescription {
	/** The name of its one view. */
	view: string;
	/** The quick filters it defines. */
	quickFilters?: QuickFilterDefinition[];
}

/** What a base file holds right now, as last saved. */
export interface StoredBase {
	quickFilters: QuickFilterDefinition[];
	views: StoredView[];
}

export interface StoredView {
	name: string;
	/** Whether a sort order is saved for the view. */
	sorted: boolean;
}

/**
 * What the acceptance specifications need from a running Obsidian, in the
 * language of the domain. Nothing here names a test tool or an Obsidian
 * internal: an implementation translates each step for the tool it drives.
 */
export interface ObsidianDriver {
	/** Problems seen while the quick filters plugin loaded; empty when it loaded cleanly. */
	pluginLoadProblems(): Promise<string[]>;

	/** Switches the quick filters plugin off, as on a device that does not have it. */
	switchOffQuickFilters(): Promise<void>;

	/** Creates an empty note. */
	createNote(name: string): Promise<void>;

	/** Creates a base over every note in the vault. */
	createBase(name: string, base: BaseDescription): Promise<void>;

	/** The names of the notes a view of a base shows right now. */
	notesShownIn(base: string, view: string): Promise<string[]>;

	/** Sorts a view by note name, using Bases' own sort control. */
	sortViewByNoteName(base: string, view: string): Promise<void>;

	/** What the file of a base holds right now. */
	storedBase(base: string): Promise<StoredBase>;
}
