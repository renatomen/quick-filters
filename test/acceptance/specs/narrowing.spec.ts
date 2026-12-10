import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { quickFilters } from '../dsl/quick-filters';

describe('Narrowing a view with quick filters', () => {
	// AE1
	it('should narrow a view when a quick filter is switched on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Projects', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Projects', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Projects', 'Everything').switchOn('Project');

		await bases.view('Projects', 'Everything').shouldShow('Alpha');
	});
});
