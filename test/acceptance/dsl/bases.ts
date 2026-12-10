import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import type { BaseDescription, QuickFilterDefinition } from '../drivers/obsidian-driver';
import { eventually } from './eventually';

export const bases = {
	async create(name: string, base: BaseDescription): Promise<void> {
		await obsidian.createBase(name, base);
	},

	/** A base as its file holds it. */
	base(name: string) {
		return {
			async shouldDefineQuickFilters(...definitions: QuickFilterDefinition[]): Promise<void> {
				await eventually(async () => {
					const stored = await obsidian.storedBase(name);
					assert.deepEqual(
						stored.quickFilters,
						definitions,
						`The base "${name}" does not define the expected quick filters`,
					);
				});
			},
		};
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

			/** Sorts the view through Bases, and waits until Bases has saved the base with the new order. */
			async sortByNoteName(): Promise<void> {
				await obsidian.sortViewByNoteName(base, view);
				await eventually(async () => {
					const stored = await obsidian.storedBase(base);
					assert.ok(
						stored.views.find((candidate) => candidate.name === view)?.sorted,
						`Bases has not saved a sort order for the view "${view}" of the base "${base}"`,
					);
				});
			},
		};
	},
};
