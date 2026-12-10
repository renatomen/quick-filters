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
	});
});
