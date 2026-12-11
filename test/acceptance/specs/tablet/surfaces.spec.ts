import { bases } from '../../dsl/bases';
import { devices } from '../../dsl/devices';
import { notes } from '../../dsl/notes';
import { quickFilters } from '../../dsl/quick-filters';
import { vault } from '../../dsl/vault';

// The specifications in this folder run on a tablet only: Obsidian's mobile interface at tablet
// size, emulated on the desktop app. No real tablet is involved.
describe('Quick filters on a tablet', () => {
	before(async () => {
		await devices.shouldBeATablet();
	});

	// A view lists every note in the vault that meets its filter, and a device remembers switches: each starts with neither.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	// AE24, at tablet size
	it('should narrow a view with a tap on pinned "Project", and switch on from the searchable list a quick filter it offers without pinning it', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.createTagged('Beta', 'project');
		await notes.create('Gamma');
		await bases.create('On a tablet', {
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
		await bases.view('On a tablet', 'Everything').shouldShow('Alpha', 'Beta', 'Gamma');

		await quickFilters.inView('On a tablet', 'Everything').tap('Project');

		await bases.view('On a tablet', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('On a tablet', 'Everything').shouldShowAsOn('Project');

		await quickFilters.inView('On a tablet', 'Everything').openList();
		await quickFilters.inView('On a tablet', 'Everything').searchListFor('hi');
		await quickFilters.inView('On a tablet', 'Everything').chooseFromList('High');
		await quickFilters.dismissList();

		await bases.view('On a tablet', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('On a tablet', 'Everything').shouldShowAsOn('High');
		await quickFilters.inView('On a tablet', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(2);
		await bases.view('On a tablet', 'Everything').shouldHaveItsOwnControlsInSight();
	});
});
