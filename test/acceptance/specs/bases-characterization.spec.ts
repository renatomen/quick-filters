import { bases } from '../dsl/bases';
import { quickFilters } from '../dsl/quick-filters';

// What Bases itself does with the data quick filters keep in a base. Quick filters is
// switched off throughout, because a device without it may be the one that changes a base.
// These specifications stay in the suite as the canary for new Obsidian releases.
describe('Bases, with quick filters switched off', () => {
	before(async () => {
		await quickFilters.switchOff();
	});

	describe('quick filter definitions in a base', () => {
		it('should still be in the base after the sort order of a view is changed through Bases', async () => {
			const project = { caption: 'Project', criteria: 'kind == "project"' };
			await bases.create('Sorted definitions', { view: 'Everything', quickFilters: [project] });

			await bases.view('Sorted definitions', 'Everything').sortByNoteName();

			await bases.base('Sorted definitions').shouldDefineQuickFilters(project);
		});
	});
});
