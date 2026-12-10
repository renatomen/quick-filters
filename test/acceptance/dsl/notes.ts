import { obsidian } from '../drivers';

export const notes = {
	async create(name: string): Promise<void> {
		await obsidian.createNote(name);
	},
};
