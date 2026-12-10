import { obsidian } from '../drivers';
import type { NoteProperties } from '../drivers/obsidian-driver';

export const notes = {
	async create(name: string, properties?: NoteProperties): Promise<void> {
		await obsidian.createNote(name, properties);
	},
};
