import { obsidian } from '../drivers';
import type { NoteMode, NotePart, NoteProperties } from '../drivers/obsidian-driver';

export const notes = {
	async create(name: string, properties?: NoteProperties): Promise<void> {
		await obsidian.createNote(name, properties);
	},

	/** Creates a note that carries the given tags. */
	async createTagged(name: string, ...tags: string[]): Promise<void> {
		await obsidian.createNote(name, { tags });
	},

	/** Creates a note that holds the given parts in order: text, embedded bases, bases written in the note. */
	async createHolding(name: string, ...parts: NotePart[]): Promise<void> {
		await obsidian.createNote(name, {}, parts);
	},

	/** Opens the note in a tab of its own, for reading or for editing. */
	async open(name: string, mode: NoteMode): Promise<void> {
		await obsidian.openNote(name, mode);
	},
};
