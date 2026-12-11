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

	/** Creates this many notes, named by the given name and a number, each with a line of text. */
	async createMany(count: number, name: string): Promise<void> {
		await obsidian.createNotes(count, name);
	},

	/** Closes the note: every tab that shows it. */
	async close(name: string): Promise<void> {
		await obsidian.closeNote(name);
	},

	/** Opens the note for editing in a pane beside what is on screen, which stays on screen. */
	async openBeside(name: string): Promise<void> {
		await obsidian.openNoteBeside(name);
	},

	/** Scrolls the note, which is in front, to its end, the way a user does. */
	async scrollToEnd(name: string): Promise<void> {
		await obsidian.scrollNoteToEnd(name);
	},

	/** Types the text at the end of the note, which is in front for editing, the way a user does. */
	async typeInto(name: string, text: string): Promise<void> {
		await obsidian.typeIntoNote(name, text);
	},

	/** Opens the note in a tab of its own, for reading or for editing. */
	async open(name: string, mode: NoteMode): Promise<void> {
		await obsidian.openNote(name, mode);
	},
};
