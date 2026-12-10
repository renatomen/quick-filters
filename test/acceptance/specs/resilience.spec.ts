import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('A view quick filters cannot narrow', () => {
	// The specifications here share one vault and one device, and some of them switch quick filters
	// off for a while. Each starts with the vault empty, no switch remembered, and quick filters on.
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringProject = [{ caption: 'Project', pinned: true }];

	// AE6
	it('should show its normal results and say that quick filters are unavailable', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Fail safe', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Fail safe', 'Everything').switchOn('Project');
		await bases.view('Fail safe', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('Fail safe').makeNarrowingImpossible();

		await quickFilters.switchBackOn();

		await bases.view('Fail safe', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Fail safe', 'Everything').shouldSayTheyAreUnavailable();
	});
});
