import { bases } from '../../dsl/bases';
import { devices } from '../../dsl/devices';
import { notes } from '../../dsl/notes';
import { quickFilters } from '../../dsl/quick-filters';

// The specifications in this folder run on a phone only: Obsidian's mobile interface at phone
// size, emulated on the desktop app. No real phone is involved.
describe('Narrowing a view with quick filters, on a phone', () => {
	before(async () => {
		await devices.shouldBeAPhone();
	});

	// AE1, at phone size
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
