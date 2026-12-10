import { bases } from '../../dsl/bases';
import { devices } from '../../dsl/devices';
import { notes } from '../../dsl/notes';
import { quickFilters } from '../../dsl/quick-filters';

describe('The quick filters a view chooses to offer, on a phone', () => {
	before(async () => {
		await devices.shouldBeAPhone();
	});

	// AE10, at phone size
	it('should keep a pinned quick filter at hand in the view, to be switched without searching for it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('At hand on a phone', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'High', pinned: false },
					],
				},
			],
		});

		await bases.view('At hand on a phone', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('At hand on a phone', 'Everything').shouldShowTogglesFor('Project');
		await quickFilters.inView('At hand on a phone', 'Everything').shouldHaveInSight('Project');
		await quickFilters.inView('At hand on a phone', 'Everything').switchOn('Project');
		await bases.view('At hand on a phone', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('At hand on a phone', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('At hand on a phone', 'Everything').shouldHaveInSight('Project');
	});
});
