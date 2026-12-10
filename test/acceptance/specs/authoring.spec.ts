import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';
import { expectedFailure } from './expected-failure';

describe('Making a quick filter from the filter of a view', () => {
	// The specifications here share one vault and one device, which remembers switches. Each starts
	// with the vault empty and no switch remembered, so it finds only what it makes itself.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	// AE13
	expectedFailure(
		'should make a quick filter from the filter of a view, switched on there, and leave the view showing the same notes',
		'shows no button that opens the actions of quick filters',
		async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Projects', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
			await bases.view('Projects', 'Everything').shouldShow('Alpha');

			await quickFilters.inView('Projects', 'Everything').saveFilterAs('Project');

			await quickFilters.inView('Projects', 'Everything').shouldShowAsOn('Project');
			await bases.view('Projects', 'Everything').shouldGoOnShowing('Alpha');
			await bases.base('Projects').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		},
	);
});
