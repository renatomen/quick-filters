/**
 * What the acceptance specifications need from a running Obsidian, in the
 * language of the domain. Nothing here names a test tool or an Obsidian
 * internal: an implementation translates each step for the tool it drives.
 */
export interface ObsidianDriver {
	/** Problems seen while the quick filters plugin loaded; empty when it loaded cleanly. */
	pluginLoadProblems(): Promise<string[]>;
}
