import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('The quick filters that are switched on in a view', () => {
	// A view with no filter of its own lists every note in the vault, and the specifications here
	// share one vault. Each starts with it empty, so its views show only the notes it makes itself.
	beforeEach(async () => {
		await vault.empty();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringProject = [{ caption: 'Project', pinned: true }];

	// AE7
	it('should leave another view of the same base showing its normal results', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Two views', {
			quickFilters: [project],
			views: [
				{ name: 'First', offers: offeringProject },
				{ name: 'Second', offers: offeringProject },
			],
		});
		await quickFilters.inView('Two views', 'First').switchOn('Project');
		await bases.view('Two views', 'First').shouldShow('Alpha');

		await places.tab('Two views').switchTo('Second');

		await bases.view('Two views', 'Second').shouldShow('Alpha', 'Beta');
	});
});
