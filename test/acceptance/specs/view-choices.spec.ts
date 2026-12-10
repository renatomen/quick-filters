import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('The quick filters a view chooses to offer', () => {
	// The specifications here share one vault and one device, which remembers switches. Each starts
	// with the vault empty and no switch remembered, so it finds only what it makes itself.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const high = { caption: 'High', criteria: 'priority == "high"' };
	const low = { caption: 'Low', criteria: 'priority == "low"' };

	// AE9
	it('should offer a view only the quick filters it has opted into', async () => {
		await bases.create('Opted in', {
			quickFilters: [project, high],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});

		await bases.open('Opted in');

		await quickFilters.inView('Opted in', 'Everything').shouldOffer('Project');
	});

	it('should offer nothing and show no toggles in a view that has made no choices, and still keep a place for quick filters there', async () => {
		await bases.create('No choices', {
			quickFilters: [project, high],
			views: [{ name: 'Everything' }],
		});

		await bases.open('No choices');

		await quickFilters.inView('No choices', 'Everything').shouldKeepAPlaceForThem();
		await quickFilters.inView('No choices', 'Everything').shouldOffer();
		await quickFilters.inView('No choices', 'Everything').shouldShowTogglesFor();
	});

	it('should ignore a choice of a view that names a quick filter its base does not define', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Stale choice', {
			quickFilters: [project],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Gone', pinned: true },
						{ caption: 'Project', pinned: true },
					],
				},
			],
		});

		await bases.open('Stale choice');

		await quickFilters.inView('Stale choice', 'Everything').shouldOffer('Project');
		await bases.base('Stale choice').shouldShowNoProblem();
		await quickFilters.inView('Stale choice', 'Everything').switchOn('Project');
		await bases.view('Stale choice', 'Everything').shouldShow('Alpha');
	});

	describe('that are pinned', () => {
		const pinningProjectOnly = {
			quickFilters: [project, high],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'High', pinned: false },
					],
				},
			],
		};

		// AE10
		it('should be at hand in the view, to be switched without searching for them', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('At hand', pinningProjectOnly);

			await bases.view('At hand', 'Everything').shouldShow('Alpha', 'Beta');

			await quickFilters.inView('At hand', 'Everything').switchOn('Project');
			await bases.view('At hand', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('At hand', 'Everything').shouldShowAsOn('Project');
		});

		// AE10, with the keyboard alone
		it('should be switched with the keyboard alone', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Keys only', pinningProjectOnly);

			await bases.view('Keys only', 'Everything').shouldShow('Alpha', 'Beta');

			await quickFilters.inView('Keys only', 'Everything').switchWithKeyboard('Project');
			await bases.view('Keys only', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Keys only', 'Everything').shouldShowAsOn('Project');
		});

		it('should be marked as on with more than colour', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Marked', pinningProjectOnly);
			await bases.view('Marked', 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView('Marked', 'Everything').shouldNotCarryTheMarkOfOn('Project');

			await quickFilters.inView('Marked', 'Everything').switchOn('Project');

			await quickFilters.inView('Marked', 'Everything').shouldShowAsOn('Project');
			await quickFilters.inView('Marked', 'Everything').shouldCarryTheMarkOfOn('Project');
		});

		it('should show that the keyboard is on a toggle while it is applying, as when it is on', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Ringed', pinningProjectOnly);
			await bases.view('Ringed', 'Everything').shouldShow('Alpha', 'Beta');
			await places.tab('Ringed').holdBackWorkingOutItsNotes();

			await quickFilters.inView('Ringed', 'Everything').switchWithKeyboard('Project');

			await quickFilters.inView('Ringed', 'Everything').shouldShowAsApplying('Project');
			await quickFilters.inView('Ringed', 'Everything').shouldShowThatTheKeyboardIsOn('Project');
			await places.tab('Ringed').workOutItsNotesAgain();
			await quickFilters.inView('Ringed', 'Everything').shouldShowAsOn('Project');
			await quickFilters.inView('Ringed', 'Everything').shouldShowThatTheKeyboardIsOn('Project');
		});

		it('should have a toggle each, in the order the view lists them, with none for a quick filter that is offered but not pinned', async () => {
			await bases.create('Some pinned', {
				quickFilters: [project, high, low],
				views: [
					{
						name: 'Everything',
						offers: [
							{ caption: 'Low', pinned: true },
							{ caption: 'High', pinned: false },
							{ caption: 'Project', pinned: true },
						],
					},
				],
			});

			await bases.open('Some pinned');

			await quickFilters.inView('Some pinned', 'Everything').shouldShowTogglesFor('Low', 'Project');
		});

		it('should not narrow a view by a quick filter that was switched on there and is no longer pinned, until it is pinned again', async () => {
			const offering = (projectPinned: boolean) => ({
				quickFilters: [project, high],
				views: [
					{
						name: 'Everything',
						offers: [
							{ caption: 'Project', pinned: projectPinned },
							{ caption: 'High', pinned: true },
						],
					},
				],
			});
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Unpinned later', offering(true));
			await quickFilters.inView('Unpinned later', 'Everything').switchOn('Project');
			await bases.view('Unpinned later', 'Everything').shouldShow('Alpha');
			await bases.close('Unpinned later');

			// As someone who edits the file of the base by hand does, or a device that syncs it.
			await bases.base('Unpinned later').writeFile(offering(false));

			// Nothing in the view could show why it is narrowed, so it is not.
			await bases.view('Unpinned later', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
			await quickFilters.inView('Unpinned later', 'Everything').shouldShowTogglesFor('High');
			await bases.base('Unpinned later').shouldShowNoProblem();
			// The switch is still remembered: pinned again, the quick filter is on as it was left.
			await bases.close('Unpinned later');
			await bases.base('Unpinned later').writeFile(offering(true));
			await bases.view('Unpinned later', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Unpinned later', 'Everything').shouldShowAsOn('Project');
		});

		it('should be there again, the ones of each view, when the base is changed to another view and back', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Three views', {
				quickFilters: [project, high],
				views: [
					{
						name: 'First',
						offers: [
							{ caption: 'Project', pinned: true },
							{ caption: 'High', pinned: false },
						],
					},
					{ name: 'Second', offers: [{ caption: 'High', pinned: true }] },
					{ name: 'Plain' },
				],
			});
			await quickFilters.inView('Three views', 'First').shouldShowTogglesFor('Project');
			await quickFilters.inView('Three views', 'First').switchOn('Project');
			await bases.view('Three views', 'First').shouldShow('Alpha');

			await places.tab('Three views').switchTo('Second');
			await quickFilters.inView('Three views', 'Second').shouldShowTogglesFor('High');
			await places.tab('Three views').switchTo('Plain');
			await quickFilters.inView('Three views', 'Plain').shouldShowTogglesFor();
			await places.tab('Three views').switchTo('First');

			await quickFilters.inView('Three views', 'First').shouldShowTogglesFor('Project');
			await quickFilters.inView('Three views', 'First').shouldShowAsOn('Project');
			await bases.view('Three views', 'First').shouldShow('Alpha');
		});

		it('should keep the keyboard on the toggle of a quick filter when the base is changed, with the keyboard, to another view that pins it', async () => {
			await bases.create('Keys across views', {
				quickFilters: [project, high],
				views: [
					{ name: 'First', offers: [{ caption: 'Project', pinned: true }] },
					{
						name: 'Second',
						offers: [
							{ caption: 'High', pinned: true },
							{ caption: 'Project', pinned: true },
						],
					},
				],
			});
			await quickFilters.inView('Keys across views', 'First').switchWithKeyboard('Project');
			await quickFilters.inView('Keys across views', 'First').shouldShowThatTheKeyboardIsOn('Project');

			await places.tab('Keys across views').switchToWithKeyboard('Second');

			await quickFilters.inView('Keys across views', 'Second').shouldShowTogglesFor('High', 'Project');
			await quickFilters.inView('Keys across views', 'Second').shouldShowThatTheKeyboardIsOn('Project');
		});

		it('should keep the keyboard on the toggle of a quick filter when the file of the base changes underneath and its toggles are drawn again', async () => {
			const laidOutAs = (layout: 'table' | 'cards', ...pinned: string[]) => ({
				quickFilters: [project, high],
				views: [{ name: 'Everything', layout, offers: pinned.map((caption) => ({ caption, pinned: true })) }],
			});
			await bases.create('Changed underneath', laidOutAs('table', 'Project'));
			await quickFilters.inView('Changed underneath', 'Everything').switchWithKeyboard('Project');
			await quickFilters.inView('Changed underneath', 'Everything').shouldShowThatTheKeyboardIsOn('Project');

			// As a sync brings it from another device: the view laid out another way, and one more quick filter pinned.
			await bases.base('Changed underneath').writeFile(laidOutAs('cards', 'High', 'Project'));

			await quickFilters.inView('Changed underneath', 'Everything').shouldShowTogglesFor('High', 'Project');
			await quickFilters.inView('Changed underneath', 'Everything').shouldShowThatTheKeyboardIsOn('Project');
		});
	});
});
