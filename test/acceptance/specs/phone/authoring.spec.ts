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

describe('Trying a quick filter on a phone', () => {
	afterEach(async () => {
		await quickFilters.preview.cancelIfOpen();
		await quickFilters.dismissList();
	});

	// AE11, AE32
	it('should create a quick filter on a phone without switching it on', async () => {
		await devices.shouldBeAPhone();
		await vault.empty();
		await devices.rememberNoSwitches();
		await notes.create('Alpha', { priority: 'high' });
		await notes.create('Beta', { priority: 'low' });
		await bases.create('Phone', { views: [{ name: 'Tasks' }] });
		const tasks = bases.view('Phone', 'Tasks');
		const filters = quickFilters.inView('Phone', 'Tasks');
		await tasks.shouldShow('Alpha', 'Beta');

		await filters.startNewQuickFilter();
		await quickFilters.draft.name('Low');
		await quickFilters.draft.requirePriority('low');
		await quickFilters.preview.shouldMatch('Beta');
		await quickFilters.draft.create();
		await filters.shouldShowAsOff('Low');
		await tasks.shouldGoOnShowing('Alpha', 'Beta');
	});

	// AE25
	it('should let me select Open and Inbox for Low on a phone', async () => {
		await devices.shouldBeAPhone();
		await vault.empty();
		await devices.rememberNoSwitches();
		await notes.create('Beta', { priority: 'low', status: 'open' });
		await bases.create('Phone', {
			views: [{ name: 'Open', filter: 'status != "done"' }, { name: 'All' }, { name: 'Inbox' }],
		});
		const open = bases.view('Phone', 'Open');
		await open.shouldShow('Beta');

		await quickFilters.inView('Phone', 'Open').startNewQuickFilter();
		const { draft } = quickFilters;
		await draft.name('Low');
		await draft.requirePriority('low');
		await draft.selectViews();
		await draft.toggleView('Inbox');
		await draft.create();
		await open.shouldOffer({ caption: 'Low', pinned: true });
		await bases.view('Phone', 'All').shouldOffer();
		await bases.view('Phone', 'Inbox').shouldOffer({ caption: 'Low', pinned: false });
	});

	// AE8
	it('should let me try a different priority and return to the same tasks', async () => {
		await devices.shouldBeAPhone();
		await vault.empty();
		await devices.rememberNoSwitches();
		await notes.create('Alpha', { priority: 'high' });
		await notes.create('Beta', { priority: 'low' });
		await bases.create('Phone', {
			quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Tasks', offers: [{ caption: 'High', pinned: true }] }],
		});
		const tasks = bases.view('Phone', 'Tasks');
		const filters = quickFilters.inView('Phone', 'Tasks');
		await tasks.shouldShow('Alpha', 'Beta');
		await filters.switchOn('High');
		await tasks.shouldShow('Alpha');
		await filters.preview('High');
		await quickFilters.preview.shouldMatch('Alpha');
		await quickFilters.preview.changePriorityTo('low');
		await quickFilters.preview.shouldMatch('Beta');
		await quickFilters.preview.cancel();
		await tasks.shouldGoOnShowing('Alpha');
	});
});

describe('Pinning a quick filter in a view, on a phone', () => {
	before(async () => {
		await devices.shouldBeAPhone();
	});

	// As above: each specification starts with neither notes nor switches.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	afterEach(async () => {
		await quickFilters.dismissList();
	});

	// AE30
	it('should leave High off when I hold its pill and dismiss its actions', async () => {
		await notes.create('Alpha', { priority: 'high' });
		await bases.create('Phone', {
			quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Tasks', offers: [{ caption: 'High', pinned: true }] }],
		});
		await bases.view('Phone', 'Tasks').shouldShow('Alpha');
		const filters = quickFilters.inView('Phone', 'Tasks');
		await filters.openPillActions('High', 'hold');
		await quickFilters.actions.shouldOffer('Edit', 'Unpin');
		await quickFilters.actions.dismiss();
		await filters.shouldShowAsOff('High');
	});

	// U21.3, at phone size: an action taken in a row closes the list, which slides away to the bottom edge.
	it('should give a quick filter a toggle when it is pinned from its row of the list, and take the toggle away when it is unpinned', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.createTagged('Beta', 'project');
		await bases.create('Pinned on a phone', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'High', pinned: false },
						{ caption: 'Project', pinned: true },
					],
				},
			],
		});
		await bases.view('Pinned on a phone', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Pinned on a phone', 'Everything').pin('High');
		await quickFilters.inView('Pinned on a phone', 'Everything').shouldShowTogglesFor('High', 'Project');
		await quickFilters.inView('Pinned on a phone', 'Everything').unpin('High');

		await quickFilters.inView('Pinned on a phone', 'Everything').shouldShowTogglesFor('Project');
		await bases.view('Pinned on a phone', 'Everything').shouldOffer({ caption: 'High', pinned: false }, { caption: 'Project', pinned: true });
	});
});
