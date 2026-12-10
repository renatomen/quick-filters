import { bases } from '../../dsl/bases';
import { devices } from '../../dsl/devices';
import { notes } from '../../dsl/notes';
import { quickFilters } from '../../dsl/quick-filters';
import { vault } from '../../dsl/vault';

describe('Making a quick filter from the filter of a view, on a phone', () => {
	before(async () => {
		await devices.shouldBeAPhone();
	});

	// A view lists every note in the vault that meets its filter, and a device remembers switches: each starts with neither.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// Something left open over the window would lie over everything the next specification does.
	afterEach(async () => {
		await quickFilters.dismissSaving();
		await quickFilters.dismissList();
	});

	// AE13, at phone size: the actions come up as a sheet from the bottom edge, and what asks for the caption slides into place.
	it('should make a quick filter from the filter of a view, switched on there, and leave the view showing the same notes', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Saved on a phone', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('Saved on a phone', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Saved on a phone', 'Everything').saveFilterAs('Project');

		await quickFilters.inView('Saved on a phone', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Saved on a phone', 'Everything').shouldHaveInSight('Project');
		await bases.view('Saved on a phone', 'Everything').shouldGoOnShowing('Alpha');
		await bases.base('Saved on a phone').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
	});
});
