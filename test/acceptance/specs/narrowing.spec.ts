import { bases } from '../dsl/bases';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('Narrowing a view with quick filters', () => {
	// A view with no filter of its own lists every note in the vault, and the specifications here
	// share one vault. Each starts with it empty, so its views show only the notes it makes itself.
	beforeEach(async () => {
		await vault.empty();
	});

	// AE1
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

	it('should show a quick filter as on once its view shows only the notes that meet it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Confirmed', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Confirmed', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Confirmed', 'Everything').shouldNotShowAsOn('Project');

		await quickFilters.inView('Confirmed', 'Everything').switchOn('Project');

		await bases.view('Confirmed', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Confirmed', 'Everything').shouldShowAsOn('Project');
	});

	it('should not show a quick filter as on when its view goes on showing notes that do not meet it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Overridden', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Overridden', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Overridden').keepEveryNoteWhateverNarrowsIt();
		await places.tab('Overridden').watchForSignals();

		await quickFilters.inView('Overridden', 'Everything').switchOn('Project');

		// The view has run again since the switch, and still shows both notes.
		await places.tab('Overridden').shouldHaveDrawn('Everything', 'Alpha', 'Beta');
		await quickFilters.inView('Overridden', 'Everything').shouldNotShowAsOn('Project');
	});

	it('should leave the file of the base exactly as it was when a quick filter is switched on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Untouched', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Untouched', 'Everything').shouldShow('Alpha', 'Beta');
		const untouched = await bases.base('Untouched').rememberedAsItIs();

		await quickFilters.inView('Untouched', 'Everything').switchOn('Project');

		await bases.view('Untouched', 'Everything').shouldShow('Alpha');
		await untouched.shouldBeExactlyAsItWas();
	});

	// AE2
	it('should restore the view when the quick filter is switched off', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Restored', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Restored', 'Everything').switchOn('Project');
		await bases.view('Restored', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Restored', 'Everything').switchOff('Project');

		await bases.view('Restored', 'Everything').shouldShow('Alpha', 'Beta');
	});

	it('should narrow the view again when a quick filter is switched on, off and on again', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Switched again', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Switched again', 'Everything').switchOn('Project');
		await bases.view('Switched again', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Switched again', 'Everything').switchOff('Project');
		await bases.view('Switched again', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Switched again', 'Everything').switchOn('Project');

		await bases.view('Switched again', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Switched again', 'Everything').shouldShowAsOn('Project');
	});

	// AE3
	it("should narrow within the view's own filter, never widen it", async () => {
		await notes.create('Alpha', { tags: ['project'], status: 'open' });
		await notes.create('Beta', { status: 'open' });
		await notes.create('Gamma', { tags: ['project'], status: 'closed' });
		await bases.create('Open work', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Open', filter: 'status == "open"', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Open work', 'Open').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Open work', 'Open').switchOn('Project');

		await bases.view('Open work', 'Open').shouldShow('Alpha');
	});

	it("should narrow within the base's own filter, never widen it", async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await notes.createTagged('Delta', 'project');
		await bases.create('Without Delta', {
			filter: 'file.basename != "Delta"',
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Without Delta', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Without Delta', 'Everything').switchOn('Project');

		await bases.view('Without Delta', 'Everything').shouldShow('Alpha');
	});

	// AE4
	it('should show only the notes that meet every quick filter that is switched on', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await notes.create('Delta', { tags: ['project'], priority: 'low' });
		await bases.create('Both on', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'High', pinned: true },
					],
				},
			],
		});
		await bases.view('Both on', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');

		await quickFilters.inView('Both on', 'Everything').switchOn('Project');
		await quickFilters.inView('Both on', 'Everything').switchOn('High');

		await bases.view('Both on', 'Everything').shouldShow('Alpha');
	});

	it('should go on narrowing by the quick filters left on when one of them is switched off', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await notes.create('Delta', { tags: ['project'], priority: 'low' });
		await bases.create('One left on', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'High', pinned: true },
					],
				},
			],
		});
		await quickFilters.inView('One left on', 'Everything').switchOn('Project');
		await quickFilters.inView('One left on', 'Everything').switchOn('High');
		await bases.view('One left on', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('One left on', 'Everything').switchOff('High');

		await bases.view('One left on', 'Everything').shouldShow('Alpha', 'Delta');
	});

	it('should show an empty view, not a problem, when no note meets every quick filter that is switched on', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await notes.create('Delta', { tags: ['project'], priority: 'low' });
		await bases.create('Nothing in common', {
			quickFilters: [
				{ caption: 'High', criteria: 'priority == "high"' },
				{ caption: 'Low', criteria: 'priority == "low"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'High', pinned: true },
						{ caption: 'Low', pinned: true },
					],
				},
			],
		});
		await bases.view('Nothing in common', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');

		await quickFilters.inView('Nothing in common', 'Everything').switchOn('High');
		await quickFilters.inView('Nothing in common', 'Everything').switchOn('Low');

		await bases.view('Nothing in common', 'Everything').shouldShowNoNotesAndNoProblem();
	});

	it('should narrow a view by a quick filter whose criteria are a group of conditions, as a filter of Bases can be', async () => {
		await notes.create('Alpha', { tags: ['project'] });
		await notes.create('Beta');
		await notes.create('Delta', { priority: 'high' });
		await bases.create('Either', {
			quickFilters: [{ caption: 'Project or high', criteria: { or: ['file.hasTag("project")', 'priority == "high"'] } }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project or high', pinned: true }] }],
		});
		await bases.view('Either', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');

		await quickFilters.inView('Either', 'Everything').switchOn('Project or high');

		await bases.view('Either', 'Everything').shouldShow('Alpha', 'Delta');
		await quickFilters.inView('Either', 'Everything').shouldShowAsOn('Project or high');
	});

	// AE5
	it('should leave the base exactly as it was when a quick filter is switched on and then off', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Switched and back', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Switched and back', 'Everything').shouldShow('Alpha', 'Beta');
		const asItWas = await bases.base('Switched and back').rememberedAsItIs();

		await quickFilters.inView('Switched and back', 'Everything').switchOn('Project');
		await bases.view('Switched and back', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Switched and back', 'Everything').switchOff('Project');
		await bases.view('Switched and back', 'Everything').shouldShow('Alpha', 'Beta');

		await asItWas.shouldBeExactlyAsItWas();
	});

	it('should leave the base exactly as it was while two quick filters are left switched on', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await notes.create('Delta', { tags: ['project'], priority: 'low' });
		await bases.create('Two left on', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'High', pinned: true },
					],
				},
			],
		});
		await bases.view('Two left on', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
		const asItWas = await bases.base('Two left on').rememberedAsItIs();

		await quickFilters.inView('Two left on', 'Everything').switchOn('Project');
		await quickFilters.inView('Two left on', 'Everything').switchOn('High');
		await bases.view('Two left on', 'Everything').shouldShow('Alpha');

		await asItWas.shouldBeExactlyAsItWas();
	});

	// A base with no filter lists every file of the vault, its own file among them. A count is
	// of notes only when the base lists nothing but notes.
	const onlyNotes = 'file.ext == "md"';

	// AE20
	it('should count only the notes that meet a quick filter that is switched on, in a view that counts its notes', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await notes.createTagged('Gamma', 'project');
		await notes.createTagged('Delta', 'project');
		await bases.create('Counted', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', countsNotes: true, offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Counted', 'Everything').shouldCountItsNotesAs(4);

		await quickFilters.inView('Counted', 'Everything').switchOn('Project');

		await bases.view('Counted', 'Everything').shouldCountItsNotesAs(3);
	});

	// AE20, for the count every view shows
	it('should report as its results only the notes that meet a quick filter that is switched on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await notes.createTagged('Gamma', 'project');
		await notes.createTagged('Delta', 'project');
		await bases.create('Reported', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Reported', 'Everything').shouldReportResults(4);

		await quickFilters.inView('Reported', 'Everything').switchOn('Project');

		await bases.view('Reported', 'Everything').shouldReportResults(3);
	});

	it('should show no group for a priority that none of the notes left by a quick filter has', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { priority: 'medium' });
		await notes.create('Delta', { tags: ['project'], priority: 'low' });
		await bases.create('Grouped', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'By priority', groupedBy: 'priority', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Grouped', 'By priority').shouldShowGroups('high', 'medium', 'low');

		await quickFilters.inView('Grouped', 'By priority').switchOn('Project');

		await bases.view('Grouped', 'By priority').shouldShowGroups('high', 'low');
	});

	it('should keep every column of a board narrowed by a quick filter once a column is hidden while narrowed and the quick filter is switched off', async () => {
		await notes.create('Alpha', { tags: ['project'], status: 'todo' });
		await notes.create('Beta', { status: 'done' });
		await notes.create('Gamma', { tags: ['project'], status: 'doing' });
		await bases.create('Board', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'By status', layout: 'board', groupedBy: 'status', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Board', 'By status').shouldShowGroups('doing', 'done', 'todo');
		await quickFilters.inView('Board', 'By status').switchOn('Project');
		await bases.view('Board', 'By status').shouldShowGroups('doing', 'todo');

		await bases.view('Board', 'By status').hideColumn('todo');
		await quickFilters.inView('Board', 'By status').switchOff('Project');

		// The column hidden stays hidden; the one the quick filter kept out comes back.
		await bases.view('Board', 'By status').shouldShowGroups('doing', 'done');
	});

	// AE25
	it('should fill a view that is limited to two notes with notes that meet the quick filter', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await notes.createTagged('Gamma', 'project');
		await notes.createTagged('Delta', 'project');
		await bases.create('Limited', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'First two', limit: 2, offers: [{ caption: 'Project', pinned: true }] }],
		});
		// A view lists its notes by name unless it is told otherwise.
		await bases.view('Limited', 'First two').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Limited', 'First two').switchOn('Project');

		await bases.view('Limited', 'First two').shouldShowThisManyOf(2, 'Alpha', 'Gamma', 'Delta');
	});

	it('should show every note that meets the quick filter when the limit of the view is above their number', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await notes.create('Delta');
		await notes.createTagged('Gamma', 'project');
		await bases.create('Roomy', {
			filter: onlyNotes,
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'First three', limit: 3, offers: [{ caption: 'Project', pinned: true }] }],
		});
		// By name, "Gamma" comes fourth: the limit leaves it out until the quick filter makes room.
		await bases.view('Roomy', 'First three').shouldShow('Alpha', 'Beta', 'Delta');

		await quickFilters.inView('Roomy', 'First three').switchOn('Project');

		await bases.view('Roomy', 'First three').shouldShow('Alpha', 'Gamma');
	});

	describe('the toggles of a view', () => {
		const offeringProject = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		};

		it('should still be shown after the layout of the view is changed through Bases', async () => {
			await bases.create('Restyled', offeringProject);
			await bases.open('Restyled');
			await quickFilters.inView('Restyled', 'Everything').shouldShowTogglesFor('Project');

			await bases.view('Restyled', 'Everything').changeLayoutTo('cards');

			await quickFilters.inView('Restyled', 'Everything').shouldShowTogglesFor('Project');
		});

		it('should be shown again after the tab of the base showed a note and went back to the base', async () => {
			await notes.createTagged('Alpha', 'project');
			await bases.create('Revisited', offeringProject);
			await bases.open('Revisited');
			await quickFilters.inView('Revisited', 'Everything').shouldShowTogglesFor('Project');

			// Bases builds the toolbar of a tab anew when the tab comes back to a base.
			await bases.view('Revisited', 'Everything').openListedNote('Alpha');
			await places.tab('Revisited').shouldHaveNoLiveView();
			await places.goBackInTabInFront();
			await places.tab('Revisited').shouldHaveLiveView('Everything');

			await quickFilters.inView('Revisited', 'Everything').shouldShowTogglesFor('Project');
		});
	});
});
