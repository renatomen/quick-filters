import assert from 'node:assert/strict';
import { obsidian } from '../drivers';

export const quickFilters = {
	async shouldHaveLoadedWithoutErrors(): Promise<void> {
		const problems = await obsidian.pluginLoadProblems();
		assert.deepEqual(problems, [], 'Quick filters did not load cleanly');
	},

	/** Runs the rest of the specifications as on a device that does not have quick filters. */
	async switchOff(): Promise<void> {
		await obsidian.switchOffQuickFilters();
	},
};
