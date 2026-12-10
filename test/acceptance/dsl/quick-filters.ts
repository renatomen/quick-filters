import assert from 'node:assert/strict';
import { obsidian } from '../drivers';

export const quickFilters = {
	async shouldHaveLoadedWithoutErrors(): Promise<void> {
		const problems = await obsidian.pluginLoadProblems();
		assert.deepEqual(problems, [], 'Quick filters did not load cleanly');
	},
};
