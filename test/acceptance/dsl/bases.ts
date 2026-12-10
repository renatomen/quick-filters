import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import { eventually } from './eventually';

export const bases = {
	async create(name: string, { view }: { view: string }): Promise<void> {
		await obsidian.createBase(name, view);
	},

	view(base: string, view: string) {
		return {
			async shouldShow(...notes: string[]): Promise<void> {
				await eventually(async () => {
					const shown = await obsidian.notesShownIn(base, view);
					assert.deepEqual(
						[...shown].sort(),
						[...notes].sort(),
						`The view "${view}" of the base "${base}" does not show the expected notes`,
					);
				});
			},
		};
	},
};
