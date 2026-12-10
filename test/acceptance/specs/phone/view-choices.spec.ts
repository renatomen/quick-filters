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

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	it('should go on showing, on the control of the list, how many quick filters are on when not all their toggles are in sight', async () => {
		const captions = ['Project', 'High priority', 'Due this week', 'Waiting on someone', 'Needs review'];
		const tagOf = (caption: string) => caption.toLowerCase().replaceAll(' ', '-');
		await notes.create('Alpha', { tags: captions.map(tagOf) });
		await notes.create('Beta', { tags: [tagOf('Project')] });
		await notes.create('Delta');
		await bases.create('Many on a phone', {
			quickFilters: captions.map((caption) => ({ caption, criteria: `file.hasTag("${tagOf(caption)}")` })),
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await bases.view('Many on a phone', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
		await quickFilters.inView('Many on a phone', 'Everything').shouldShowOnTheListControlThatNoneAreOn();
		await quickFilters.inView('Many on a phone', 'Everything').openList();

		await quickFilters.inView('Many on a phone', 'Everything').chooseFromList('Project');
		await quickFilters.inView('Many on a phone', 'Everything').chooseFromList('Waiting on someone');
		await quickFilters.inView('Many on a phone', 'Everything').chooseFromList('Needs review');
		await quickFilters.dismissList();

		await bases.view('Many on a phone', 'Everything').shouldShow('Alpha');
		// The view has a toggle for each of the five, and the phone is not wide enough to have them all in sight.
		await quickFilters.inView('Many on a phone', 'Everything').shouldShowTogglesFor(...captions);
		await quickFilters.inView('Many on a phone', 'Everything').shouldHaveOutOfSight('Needs review');
		await quickFilters.inView('Many on a phone', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(3);
	});
});
