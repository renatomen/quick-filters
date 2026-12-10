/**
 * What the acceptance specifications need from a running Obsidian, in the
 * language of the domain. Nothing here names a test tool or an Obsidian
 * internal: an implementation translates each step for the tool it drives.
 */
export interface ObsidianDriver {
	/** Problems seen while the quick filters plugin loaded; empty when it loaded cleanly. */
	pluginLoadProblems(): Promise<string[]>;

	/** Creates an empty note. */
	createNote(name: string): Promise<void>;

	/** Creates a base over every note in the vault, with one view. */
	createBase(name: string, view: string): Promise<void>;

	/** The names of the notes a view of a base shows right now. */
	notesShownIn(base: string, view: string): Promise<string[]>;
}
