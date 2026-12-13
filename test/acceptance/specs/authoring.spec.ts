import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('Making a quick filter from the filter of a view', () => {
	// The specifications here share one vault and one device, which remembers switches. Each starts
	// with the vault empty and no switch remembered, so it finds only what it makes itself.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does,
	// and a notice it left on screen would be read by the next one as its own.
	afterEach(async () => {
		await quickFilters.dismissSaving();
		await quickFilters.dismissList();
		await quickFilters.dismissNotices();
	});

	// AE13
	it('should make a quick filter from the filter of a view, switched on there, and leave the view showing the same notes', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Projects', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('Projects', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Projects', 'Everything').saveFilterAs('Project');

		await quickFilters.inView('Projects', 'Everything').shouldShowAsOn('Project');
		await bases.view('Projects', 'Everything').shouldGoOnShowing('Alpha');
		await bases.base('Projects').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
	});

	// AE14
	it('should show the notes the filter of the view kept out once the quick filter made of it is switched off', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Freed', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('Freed', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Freed', 'Everything').saveFilterAs('Project');
		await quickFilters.inView('Freed', 'Everything').shouldShowAsOn('Project');
		await bases.view('Freed', 'Everything').shouldGoOnShowing('Alpha');

		await quickFilters.inView('Freed', 'Everything').switchOff('Project');

		// The filter is the quick filter's now, and no longer the view's: off, nothing holds the other notes back.
		await quickFilters.inView('Freed', 'Everything').shouldShowAsOff('Project');
		await bases.view('Freed', 'Everything').shouldShow('Alpha', 'Beta');
		// And on again, it narrows as the filter of the view did.
		await quickFilters.inView('Freed', 'Everything').switchOn('Project');
		await bases.view('Freed', 'Everything').shouldShow('Alpha');
	});

	it('should pin the quick filter it makes, so that its toggle stays in the view once it is switched off', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Pinned', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('Pinned', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Pinned', 'Everything').saveFilterAs('Project');
		await quickFilters.inView('Pinned', 'Everything').shouldShowAsOn('Project');

		await quickFilters.inView('Pinned', 'Everything').switchOff('Project');

		await quickFilters.inView('Pinned', 'Everything').shouldShowAsOff('Project');
		await quickFilters.inView('Pinned', 'Everything').shouldShowTogglesFor('Project');
		await bases.view('Pinned', 'Everything').shouldOffer({ caption: 'Project', pinned: true });
	});

	it('should refuse to save a quick filter with no caption, say so where the caption is asked for, and leave the base as it was', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('No caption', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('No caption', 'Everything').shouldShow('Alpha');
		const base = await bases.base('No caption').rememberedAsItIs();
		await quickFilters.inView('No caption', 'Everything').askToSaveFilter();

		await quickFilters.captionQuestion.save();
		await quickFilters.captionQuestion.shouldStillAskAndSay(/needs a caption/i);
		// A caption of blanks is no caption.
		await quickFilters.captionQuestion.type('   ');
		await quickFilters.captionQuestion.save();
		await quickFilters.captionQuestion.shouldStillAskAndSay(/needs a caption/i);
		await base.shouldBeExactlyAsItWas();

		// The refusal is not the end of it: with a caption, the same question saves.
		await quickFilters.captionQuestion.type('Project');
		await quickFilters.captionQuestion.shouldAskAndSayNothing();
		await quickFilters.captionQuestion.save();
		await quickFilters.inView('No caption', 'Everything').shouldShowAsOn('Project');
		await bases.base('No caption').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
	});

	it('should make a quick filter from one of two conditions a view requires, and leave the other on the view', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { priority: 'high' });
		await notes.create('Delta', { tags: ['project'] });
		await bases.create('Two conditions', {
			views: [{ name: 'Everything', filter: { and: ['file.hasTag("project")', 'priority == "high"'] } }],
		});
		await bases.view('Two conditions', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Two conditions', 'Everything').saveConditionAs('file.hasTag("project")', 'Project');

		await quickFilters.inView('Two conditions', 'Everything').shouldShowAsOn('Project');
		await bases.view('Two conditions', 'Everything').shouldGoOnShowing('Alpha');
		await bases.base('Two conditions').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		await bases.view('Two conditions', 'Everything').shouldHaveAsItsOwnFilter({ and: ['priority == "high"'] });
		// The other condition is still the view's own: without "Project", the view shows the notes of high priority, tagged or not, and no other.
		await quickFilters.inView('Two conditions', 'Everything').switchOff('Project');
		await bases.view('Two conditions', 'Everything').shouldShow('Alpha', 'Beta');
	});

	it('should offer the whole filter only, of a view whose filter allows any of several conditions', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta', { priority: 'high' });
		await notes.create('Delta');
		await bases.create('Any of', {
			views: [{ name: 'Everything', filter: { or: ['file.hasTag("project")', 'priority == "high"'] } }],
		});
		await bases.view('Any of', 'Everything').shouldShow('Alpha', 'Beta');

		// One of the conditions taken out of such a filter would change what the view shows: there is no saving it in part.
		await quickFilters.inView('Any of', 'Everything').shouldOfferToSaveTheWholeFilterOnly();
		await quickFilters.captionQuestion.type('Project or high');
		await quickFilters.captionQuestion.save();

		await quickFilters.inView('Any of', 'Everything').shouldShowAsOn('Project or high');
		await bases.view('Any of', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await bases.base('Any of').shouldDefineQuickFilters({
			caption: 'Project or high',
			criteria: { or: ['file.hasTag("project")', 'priority == "high"'] },
		});
		await bases.view('Any of', 'Everything').shouldHaveNoFilterOfItsOwn();
	});

	it('should offer nothing to save in a view with no filter of its own, whatever the filter of its base, and say why', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		// The filter of the base is not the filter of a view: it is not for saving.
		await bases.create('No filter', { filter: 'file.hasTag("project")', views: [{ name: 'Everything' }] });
		await bases.view('No filter', 'Everything').shouldShow('Alpha');
		const base = await bases.base('No filter').rememberedAsItIs();

		await quickFilters.inView('No filter', 'Everything').shouldWithholdSavingFilter(/no filter of its own/i);

		await base.shouldBeExactlyAsItWas();
	});

	it('should offer nothing to save in a view where quick filters are unavailable, and say why', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { tags: ['project'] });
		await bases.create('Unavailable', {
			quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Everything', filter: 'file.hasTag("project")', offers: [{ caption: 'High', pinned: true }] }],
		});
		await bases.view('Unavailable', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Unavailable').keepEveryNoteWhateverNarrowsIt();
		await quickFilters.inView('Unavailable', 'Everything').switchOn('High');
		await quickFilters.inView('Unavailable', 'Everything').shouldSayTheyAreUnavailable();
		const base = await bases.base('Unavailable').rememberedAsItIs();

		// A filter saved here would stop narrowing the view: the quick filter made of it could not be applied.
		await quickFilters.inView('Unavailable', 'Everything').shouldWithholdSavingFilter(/unavailable in this view/i);

		await base.shouldBeExactlyAsItWas();
	});

	it('should leave the other views of the base not offering the quick filter it makes', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Two views', {
			quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
			views: [
				{ name: 'Projects', filter: 'file.hasTag("project")' },
				{ name: 'All', offers: [{ caption: 'High', pinned: true }] },
				{ name: 'Plain' },
			],
		});
		await bases.view('Two views', 'Projects').shouldShow('Alpha');

		await quickFilters.inView('Two views', 'Projects').saveFilterAs('Project');

		await quickFilters.inView('Two views', 'Projects').shouldShowAsOn('Project');
		await bases.view('Two views', 'Projects').shouldOffer({ caption: 'Project', pinned: true });
		// The views it was not saved from offer what they offered, in the file and to whoever looks.
		await bases.view('Two views', 'All').shouldOffer({ caption: 'High', pinned: true });
		await bases.view('Two views', 'Plain').shouldOffer();
		await places.tab('Two views').switchTo('All');
		await quickFilters.inView('Two views', 'All').shouldOffer('High');
		await quickFilters.inView('Two views', 'All').shouldShowTogglesFor('High');
		await places.tab('Two views').switchTo('Plain');
		await quickFilters.inView('Two views', 'Plain').shouldOffer();
		await quickFilters.inView('Two views', 'Plain').shouldShowTogglesFor();
		// And the view it was saved from still has it on, back from the others.
		await places.tab('Two views').switchTo('Projects');
		await quickFilters.inView('Two views', 'Projects').shouldShowAsOn('Project');
		await bases.view('Two views', 'Projects').shouldShow('Alpha');
	});

	describe('writing the file of the base', () => {
		// A base as Bases and other tools leave one: sections of Bases' own, and things quick filters know nothing about.
		const sections = {
			filters: { or: ['file.hasTag("project")', 'file.hasTag("idea")'] },
			formulas: { letters: 'file.name.length' },
			properties: { 'note.priority': { displayName: 'Priority' }, 'formula.letters': { displayName: 'Letters' } },
			summaries: { spread: 'values.max() - values.min()' },
			somethingElse: { kept: ['as', 'it', 'is'], count: 3 },
		};
		const cards = { type: 'cards', name: 'Cards', filters: { and: ['priority == "high"'] }, image: 'note.cover' };
		const plain = { type: 'table', name: 'Plain' };
		const projects = {
			type: 'table',
			name: 'Projects',
			// A property of notes by its name alone, as Bases writes it in the order of a view.
			order: ['file.name', 'priority', 'formula.letters'],
			limit: 20,
			columnSize: { 'file.name': 240 },
			somethingOfAnotherPlugin: { kept: true },
		};

		it('should leave everything else the file holds with the same data, as Bases itself saves it', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta', { tags: ['idea'] });
			await bases.createHolding('Sections', {
				...sections,
				views: [cards, { ...projects, filters: { and: ['priority == "high"'] } }, plain],
			});
			await bases.open('Sections');
			await places.tab('Sections').switchTo('Projects');
			await bases.view('Sections', 'Projects').shouldShow('Alpha');

			await quickFilters.inView('Sections', 'Projects').saveFilterAs('High');

			await quickFilters.inView('Sections', 'Projects').shouldShowAsOn('High');
			// Bases saves the base: the view loses its filter and gains its choice, and everything else holds what it held.
			await bases.base('Sections').shouldHold({
				quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
				...sections,
				views: [cards, { ...projects, quickFilters: [{ caption: 'High', pinned: true }] }, plain],
			});
			// Nothing writes it again: neither quick filters, nor Bases from what it held before the save.
			const written = await bases.base('Sections').rememberedAsItIs();
			await written.shouldBeExactlyAsItWas();
		});

		it('should have Bases keep what was saved when Bases next saves the base itself', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Saved again', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
			await bases.view('Saved again', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Saved again', 'Everything').saveFilterAs('Project');
			await quickFilters.inView('Saved again', 'Everything').shouldShowAsOn('Project');

			// Bases writes the base from what it holds in memory: that has to be the file as quick filters wrote it.
			await bases.view('Saved again', 'Everything').sortByNoteName();

			await bases.base('Saved again').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
			await bases.view('Saved again', 'Everything').shouldOffer({ caption: 'Project', pinned: true });
			await bases.view('Saved again', 'Everything').shouldHaveNoFilterOfItsOwn();
			await quickFilters.inView('Saved again', 'Everything').shouldShowAsOn('Project');
			await bases.view('Saved again', 'Everything').shouldShow('Alpha');
		});

		it('should write what the file held for the view, not what the view showed while another quick filter narrowed it', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta', { tags: ['project'] });
			await notes.create('Delta', { priority: 'high' });
			await bases.create('Narrowed', {
				quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
				views: [{ name: 'Everything', filter: 'file.hasTag("project")', offers: [{ caption: 'High', pinned: true }] }],
			});
			await quickFilters.inView('Narrowed', 'Everything').switchOn('High');
			await bases.view('Narrowed', 'Everything').shouldShow('Alpha');

			await quickFilters.inView('Narrowed', 'Everything').saveFilterAs('Project');

			await quickFilters.inView('Narrowed', 'Everything').shouldShowAsOn('Project');
			await quickFilters.inView('Narrowed', 'Everything').shouldShowAsOn('High');
			await bases.view('Narrowed', 'Everything').shouldGoOnShowing('Alpha');
			// The file holds the filter of the view as a quick filter, and nothing of what narrowed the view.
			await bases.base('Narrowed').shouldHold({
				quickFilters: [
					{ caption: 'High', criteria: 'priority == "high"' },
					{ caption: 'Project', criteria: 'file.hasTag("project")' },
				],
				views: [
					{
						type: 'table',
						name: 'Everything',
						quickFilters: [
							{ caption: 'High', pinned: true },
							{ caption: 'Project', pinned: true },
						],
					},
				],
			});
		});
	});

	describe('with a caption the base already has a quick filter with', () => {
		// "Project" is, to begin with, the notes of high priority; another view offers it too.
		beforeEach(async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta', { tags: ['project'] });
			await notes.create('Delta', { priority: 'high' });
			await bases.create('Taken', {
				quickFilters: [{ caption: 'Project', criteria: 'priority == "high"' }],
				views: [
					{ name: 'Everything', filter: 'file.hasTag("project")' },
					{ name: 'Other', offers: [{ caption: 'Project', pinned: false }] },
				],
			});
			await bases.view('Taken', 'Everything').shouldShow('Alpha', 'Beta');
		});

		it('should say so as the caption is typed, ask before it replaces, and replace nothing at a key pressed without reading', async () => {
			const base = await bases.base('Taken').rememberedAsItIs();
			await quickFilters.inView('Taken', 'Everything').askToSaveFilter();

			// Captions are told apart whatever their capitals.
			await quickFilters.captionQuestion.type('project');
			await quickFilters.captionQuestion.shouldAskAndSay(/already has a quick filter "Project"/);
			await quickFilters.captionQuestion.save();
			await quickFilters.replacingQuestion.shouldAskAbout('Project');
			await quickFilters.replacingQuestion.pressTheKeyThatConfirms();

			await quickFilters.shouldAskNothing();
			await base.shouldBeExactlyAsItWas();
			await quickFilters.inView('Taken', 'Everything').shouldShowTogglesFor();
			await bases.view('Taken', 'Everything').shouldShow('Alpha', 'Beta');
		});

		it('should give that quick filter the filter of the view once replacing is confirmed, for every view that offers it', async () => {
			await quickFilters.inView('Taken', 'Everything').askToSaveFilter();
			await quickFilters.captionQuestion.type('project');
			await quickFilters.captionQuestion.save();
			await quickFilters.replacingQuestion.shouldAskAbout('Project');

			await quickFilters.replacingQuestion.replace();

			// It keeps the caption as the base spells it.
			await quickFilters.inView('Taken', 'Everything').shouldShowAsOn('Project');
			await bases.view('Taken', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
			await bases.base('Taken').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
			await bases.view('Taken', 'Everything').shouldHaveNoFilterOfItsOwn();
			await bases.view('Taken', 'Everything').shouldOffer({ caption: 'Project', pinned: true });
			await bases.view('Taken', 'Other').shouldOffer({ caption: 'Project', pinned: false });
		});
	});

	it('should save nothing, and say why, when the filter of the view is no longer the one it was asked to save', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { priority: 'high' });
		await bases.create('Changed underneath', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('Changed underneath', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Changed underneath', 'Everything').askToSaveFilter();
		// While the caption is asked for, the filter of the view becomes another, as it would when the file arrives from another device.
		await bases.base('Changed underneath').writeFile({ views: [{ name: 'Everything', filter: 'priority == "high"' }] });
		const base = await bases.base('Changed underneath').rememberedAsItIs();

		await quickFilters.captionQuestion.type('Project');
		await quickFilters.captionQuestion.save();

		await quickFilters.shouldSayInANoticeThatNothingWasSaved(/filter of this view has changed/i);
		await base.shouldBeExactlyAsItWas();
		await bases.view('Changed underneath', 'Everything').shouldShow('Alpha', 'Beta');
	});

	it('should make a quick filter from one of the conditions a view requires with the keyboard alone, and leave the keyboard where it was', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { priority: 'high' });
		await bases.create('Condition by keyboard', {
			views: [{ name: 'Everything', filter: { and: ['file.hasTag("project")', 'priority == "high"'] } }],
		});
		await bases.view('Condition by keyboard', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Condition by keyboard', 'Everything').saveConditionWithKeyboardAs('priority == "high"', 'High');

		await quickFilters.inView('Condition by keyboard', 'Everything').shouldShowAsOn('High');
		await bases.base('Condition by keyboard').shouldDefineQuickFilters({ caption: 'High', criteria: 'priority == "high"' });
		await bases.view('Condition by keyboard', 'Everything').shouldHaveAsItsOwnFilter({ and: ['file.hasTag("project")'] });
		await quickFilters.inView('Condition by keyboard', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
	});

	it('should make a quick filter from the filter of a view with the keyboard alone, and leave the keyboard where it was', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('By keyboard', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('By keyboard', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('By keyboard', 'Everything').saveFilterWithKeyboardAs('Project');

		await quickFilters.inView('By keyboard', 'Everything').shouldShowAsOn('Project');
		await bases.view('By keyboard', 'Everything').shouldGoOnShowing('Alpha');
		await quickFilters.inView('By keyboard', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
	});

	it('should show the view unfiltered, and offer the quick filter switched off, where the base is opened on another device', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Carried', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('Carried', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Carried', 'Everything').saveFilterAs('Project');
		await quickFilters.inView('Carried', 'Everything').shouldShowAsOn('Project');
		await bases.close('Carried');

		// Another device has the vault, and so the file of the base, and nothing of what this device remembers.
		await devices.rememberNoSwitches();
		await devices.restartObsidian();

		await bases.view('Carried', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Carried', 'Everything').shouldOffer('Project');
		await quickFilters.inView('Carried', 'Everything').shouldShowTogglesFor('Project');
		await quickFilters.inView('Carried', 'Everything').shouldShowAsOff('Project');
		await bases.view('Carried', 'Everything').shouldHaveNoFilterOfItsOwn();
		await bases.base('Carried').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		// The file carries the filter as a quick filter: switched on there, it narrows as the filter of the view did here.
		await quickFilters.inView('Carried', 'Everything').switchOn('Project');
		await bases.view('Carried', 'Everything').shouldShow('Alpha');
	});
});

describe('Changing a quick filter by editing a copy of it in the filter of a view', () => {
	// As above: one vault and one device for all, each specification starting with neither notes nor switches.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	afterEach(async () => {
		await quickFilters.dismissSaving();
		await quickFilters.dismissList();
		await quickFilters.dismissNotices();
	});

	it('should show what can be done about a quick filter from its row of the list, switch nothing, and keep the list open', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Row actions', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: false }] }],
		});
		await bases.view('Row actions', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Row actions', 'Everything').openList();

		await quickFilters.inView('Row actions', 'Everything').openActionsOf('Project');

		await quickFilters.actions.shouldOffer('Edit', 'Copy to view filter');
		// Pressing the button of the actions is not choosing the quick filter, and neither is going back without an action.
		await quickFilters.actions.dismiss();
		await quickFilters.inView('Row actions', 'Everything').shouldFindInList('Project');
		await quickFilters.inView('Row actions', 'Everything').shouldListAsOff('Project');
		await bases.view('Row actions', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		// The keyboard is back where the list is searched.
		await quickFilters.inView('Row actions', 'Everything').searchListFor('pro');
		await quickFilters.inView('Row actions', 'Everything').shouldFindInList('Project');
	});

	// AE15
	it('should give a quick filter the criteria its copy was changed to in the filter of a view, once the copy is saved over it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Beta', 'client');
		await notes.create('Delta');
		await bases.create('Edited', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Edited', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');

		// Editing puts a copy of what "Project" asks for into the filter of the view, where Bases' own editor can change it.
		await quickFilters.inView('Edited', 'Everything').copyToViewFilter('Project');
		await bases.view('Edited', 'Everything').shouldHaveAsItsOwnFilter({ and: ['file.hasTag("project")'] });
		await bases.view('Edited', 'Everything').shouldShow('Alpha');
		await bases.view('Edited', 'Everything').changeTagAskedForThroughBases('project', 'client');
		await bases.view('Edited', 'Everything').shouldShow('Beta');
		await quickFilters.inView('Edited', 'Everything').saveCopyOver('Project');

		// The copy has left the filter of the view and is what "Project" asks for now; as after any save, "Project" is on.
		await bases.base('Edited').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("client")' });
		await bases.view('Edited', 'Everything').shouldHaveNoFilterOfItsOwn();
		await quickFilters.inView('Edited', 'Everything').shouldShowAsOn('Project');
		await bases.view('Edited', 'Everything').shouldGoOnShowing('Beta');
		await quickFilters.inView('Edited', 'Everything').switchOff('Project');
		await bases.view('Edited', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
		await quickFilters.inView('Edited', 'Everything').switchOn('Project');
		await bases.view('Edited', 'Everything').shouldShow('Beta');
	});

	it("should save the copy as Bases' own editor last changed it, when it is saved over straight after the change", async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Beta', 'client');
		await notes.create('Delta');
		await bases.create('Hurried', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Hurried', 'Everything').copyToViewFilter('Project');
		await bases.view('Hurried', 'Everything').shouldShow('Alpha');

		// Bases writes a change made in its editor to the file a moment later: a user is faster than that.
		await bases.view('Hurried', 'Everything').changeTagAskedForThroughBasesAndGoStraightOn('project', 'client');
		await quickFilters.inView('Hurried', 'Everything').saveCopyOver('Project');

		await bases.base('Hurried').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("client")' });
		await bases.view('Hurried', 'Everything').shouldHaveNoFilterOfItsOwn();
		await quickFilters.inView('Hurried', 'Everything').shouldShowAsOn('Project');
		await bases.view('Hurried', 'Everything').shouldGoOnShowing('Beta');
		// And Bases, which wrote its own change in between, does not put back what it held.
		await bases.base('Hurried').shouldGoOnDefiningQuickFilters({ caption: 'Project', criteria: 'file.hasTag("client")' });
	});

	it('should say in the view that the quick filter is being edited there, also when the view is shown again, and in no other view', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Being edited', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [
				{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] },
				{ name: 'Other', offers: [{ caption: 'Project', pinned: true }] },
			],
		});
		await quickFilters.inView('Being edited', 'Everything').shouldNotSayItIsEditing();

		await quickFilters.inView('Being edited', 'Everything').copyToViewFilter('Project');

		await quickFilters.inView('Being edited', 'Everything').shouldSayItIsEditing('Project');
		// The copy is in the filter of this view and of no other: another view says nothing, and this one says it again when it is back.
		await places.tab('Being edited').switchTo('Other');
		await quickFilters.inView('Being edited', 'Other').shouldNotSayItIsEditing();
		await places.tab('Being edited').switchTo('Everything');
		await quickFilters.inView('Being edited', 'Everything').shouldSayItIsEditing('Project');
	});

	it('should go on with the edit when the base is renamed meanwhile, and save the copy over the quick filter in the renamed base', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Named before', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Named before', 'Everything').copyToViewFilter('Project');
		await quickFilters.inView('Named before', 'Everything').shouldSayItIsEditing('Project');

		await bases.base('Named before').renameTo('Named after');

		await quickFilters.inView('Named after', 'Everything').shouldSayItIsEditing('Project');
		await quickFilters.inView('Named after', 'Everything').saveCopyOver('Project');
		await bases.view('Named after', 'Everything').shouldHaveNoFilterOfItsOwn();
		await bases.base('Named after').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		await quickFilters.inView('Named after', 'Everything').shouldNotSayItIsEditing();
	});

	it('should not offer to edit a quick filter in a view where one is being edited already, and say which', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Beta', 'client');
		await bases.create('One at a time', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'Client', criteria: 'file.hasTag("client")' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'Client', pinned: true },
					],
				},
			],
		});
		await quickFilters.inView('One at a time', 'Everything').copyToViewFilter('Project');
		await quickFilters.inView('One at a time', 'Everything').shouldSayItIsEditing('Project');

		await quickFilters.inView('One at a time', 'Everything').openActionsOf('Client');

		await quickFilters.actions.shouldWithhold('Edit', /"Project" is already being edited in this view/);
		await quickFilters.actions.shouldWithhold('Copy to view filter', /"Project" is already being edited in this view/);
		await quickFilters.actions.dismiss();
		await bases.view('One at a time', 'Everything').shouldHaveAsItsOwnFilter({ and: ['file.hasTag("project")'] });
	});

	it('should take the copy out of the filter of the view when it is discarded, and leave the quick filter and the filter of the view as they were', async () => {
		await notes.createTagged('Alpha', 'work', 'project');
		await notes.createTagged('Beta', 'home', 'client');
		await notes.createTagged('Gamma', 'work');
		await notes.createTagged('Delta', 'project');
		const workOrHome = { or: ['file.hasTag("work")', 'file.hasTag("home")'] };
		await bases.create('Discarded', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Mine', filter: workOrHome, offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Discarded', 'Mine').shouldShow('Alpha', 'Beta', 'Gamma');
		await quickFilters.inView('Discarded', 'Mine').copyToViewFilter('Project');
		await bases.view('Discarded', 'Mine').shouldHaveAsItsOwnFilter({ and: [workOrHome, 'file.hasTag("project")'] });
		await bases.view('Discarded', 'Mine').shouldShow('Alpha');
		await bases.view('Discarded', 'Mine').changeTagAskedForThroughBases('project', 'client');
		await bases.view('Discarded', 'Mine').shouldShow('Beta');

		await quickFilters.inView('Discarded', 'Mine').discardCopy();

		// The filter of the view is what it was, in the shape it had; "Project" asks for what it asked for; nothing is being edited.
		await bases.view('Discarded', 'Mine').shouldHaveAsItsOwnFilter(workOrHome);
		await bases.view('Discarded', 'Mine').shouldShow('Alpha', 'Beta', 'Gamma');
		await bases.base('Discarded').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		await quickFilters.inView('Discarded', 'Mine').shouldNotSayItIsEditing();
		await quickFilters.inView('Discarded', 'Mine').switchOn('Project');
		await bases.view('Discarded', 'Mine').shouldShow('Alpha');
	});

	it('should discard nothing, say why, and end the edit, when the filter of the view no longer has a condition where the copy was put', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		const withoutACopy = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		};
		await bases.create('Copy gone', withoutACopy);
		await quickFilters.inView('Copy gone', 'Everything').copyToViewFilter('Project');
		await bases.view('Copy gone', 'Everything').shouldShow('Alpha');
		// The file of the base is written from elsewhere, as by another device, without the copy.
		await bases.base('Copy gone').writeFile(withoutACopy);
		await bases.view('Copy gone', 'Everything').shouldShow('Alpha', 'Beta');
		const asItWas = await bases.base('Copy gone').rememberedAsItIs();

		await quickFilters.inView('Copy gone', 'Everything').discardCopy();

		await quickFilters.shouldSayInANoticeThatNothingWasChanged(/no longer has a condition where the copy was put/);
		await asItWas.shouldBeExactlyAsItWas();
		await quickFilters.inView('Copy gone', 'Everything').shouldNotSayItIsEditing();
	});

	it('should leave the quick filter with the criteria it had when its edit is abandoned, and keep nothing of the edit past a restart of Obsidian', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Beta', 'client');
		await notes.createTagged('Gamma', 'project', 'client');
		const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
		const everything = { type: 'table', name: 'Everything', quickFilters: [{ caption: 'Project', pinned: true }] };
		await bases.createHolding('Abandoned', { quickFilters: [project], views: [everything] });
		await bases.open('Abandoned');
		const synced = await devices.whatQuickFiltersSyncRememberedAsItIs();
		await quickFilters.inView('Abandoned', 'Everything').copyToViewFilter('Project');
		await bases.view('Abandoned', 'Everything').changeTagAskedForThroughBases('project', 'client');
		await bases.view('Abandoned', 'Everything').shouldShow('Beta', 'Gamma');
		await quickFilters.inView('Abandoned', 'Everything').shouldSayItIsEditing('Project');

		// Nothing is saved over and nothing is discarded: the user quits.
		await devices.restartObsidian();

		// The copy is a filter of the view like any other now. The base holds nothing else of the edit, and nothing is said of one.
		await bases.base('Abandoned').shouldHold({
			quickFilters: [project],
			views: [{ type: 'table', name: 'Everything', filters: { and: ['file.hasTag("client")'] }, quickFilters: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Abandoned', 'Everything').shouldShow('Beta', 'Gamma');
		await quickFilters.inView('Abandoned', 'Everything').shouldNotSayItIsEditing();
		await synced.shouldBeExactlyAsItWas();
		// "Project" asks for what it asked for before the edit.
		await quickFilters.inView('Abandoned', 'Everything').switchOn('Project');
		await bases.view('Abandoned', 'Everything').shouldShow('Gamma');
	});

	it('should change nothing when replacing the quick filter is declined, and go on with the edit', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Beta', 'client');
		await bases.create('Declined', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Declined', 'Everything').copyToViewFilter('Project');
		await bases.view('Declined', 'Everything').changeTagAskedForThroughBases('project', 'client');
		await bases.view('Declined', 'Everything').shouldShow('Beta');
		const asItWas = await bases.base('Declined').rememberedAsItIs();

		await quickFilters.inView('Declined', 'Everything').saveCopyOverAsFarAsReplacing('Project');
		await quickFilters.replacingQuestion.decline();

		// The file is what it was, nothing is said, and the copy is still there to be saved over or discarded.
		await asItWas.shouldBeExactlyAsItWas();
		await quickFilters.shouldShowNoNotice();
		await quickFilters.inView('Declined', 'Everything').shouldSayItIsEditing('Project');
		await bases.view('Declined', 'Everything').shouldShow('Beta');
		await quickFilters.inView('Declined', 'Everything').saveCopyOver('Project');
		await bases.base('Declined').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("client")' });
		await quickFilters.inView('Declined', 'Everything').shouldNotSayItIsEditing();
	});

	it('should not offer to edit a quick filter in a view where quick filters are unavailable, and say why', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { tags: ['project'] });
		await bases.create('No edit', {
			quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Everything', offers: [{ caption: 'High', pinned: true }] }],
		});
		await bases.view('No edit', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('No edit').keepEveryNoteWhateverNarrowsIt();
		await quickFilters.inView('No edit', 'Everything').switchOn('High');
		await quickFilters.inView('No edit', 'Everything').shouldSayTheyAreUnavailable();
		const base = await bases.base('No edit').rememberedAsItIs();

		await quickFilters.inView('No edit', 'Everything').openActionsOf('High');

		// A copy put into the filter of a view that cannot be narrowed could not be seen to do anything, nor saved from there.
		await quickFilters.actions.shouldWithhold('Edit', /unavailable in this view/i);
		await quickFilters.actions.shouldWithhold('Copy to view filter', /unavailable in this view/i);
		await quickFilters.actions.dismiss();
		await base.shouldBeExactlyAsItWas();
	});

	it('should save nothing over a quick filter from a view where quick filters have become unavailable, say why, and still discard the copy', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { tags: ['project'] });
		await notes.create('Delta');
		await bases.create('Unavailable since', {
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
		await quickFilters.inView('Unavailable since', 'Everything').copyToViewFilter('Project');
		await bases.view('Unavailable since', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Unavailable since').keepEveryNoteWhateverNarrowsIt();
		await quickFilters.inView('Unavailable since', 'Everything').switchOn('High');
		await quickFilters.inView('Unavailable since', 'Everything').shouldSayTheyAreUnavailable();
		const base = await bases.base('Unavailable since').rememberedAsItIs();

		await quickFilters.inView('Unavailable since', 'Everything').pressSaveOver();

		await quickFilters.shouldSayInANoticeThatNothingWasSaved(/unavailable in this view/i);
		await quickFilters.shouldAskNothing();
		await base.shouldBeExactlyAsItWas();
		// Discarding is the way out of an edit wherever the view stands.
		await quickFilters.inView('Unavailable since', 'Everything').discardCopy();
		await bases.view('Unavailable since', 'Everything').shouldHaveNoFilterOfItsOwn();
		await quickFilters.inView('Unavailable since', 'Everything').shouldNotSayItIsEditing();
	});

	it('should open the actions of the quick filter picked out in the list with the keyboard alone, say the key for it in the list, and take one', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.createTagged('Beta', 'client');
		await bases.create('By keyboard', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'Client', criteria: 'file.hasTag("client")' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'Client', pinned: true },
					],
				},
			],
		});
		await bases.view('By keyboard', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('By keyboard', 'Everything').openListWithKeyboard();
		await quickFilters.inView('By keyboard', 'Everything').shouldSayInListWhichKeyOpensActions();

		await quickFilters.inView('By keyboard', 'Everything').openActionsWithKeyboardOf('Client');
		await quickFilters.actions.shouldOffer('Edit', 'Copy to view filter');
		await quickFilters.actions.takeWithKeyboard('Copy to view filter');

		await quickFilters.shouldShowNoList();
		await quickFilters.inView('By keyboard', 'Everything').shouldSayItIsEditing('Client');
		await bases.view('By keyboard', 'Everything').shouldHaveAsItsOwnFilter({ and: ['file.hasTag("client")'] });
		await bases.view('By keyboard', 'Everything').shouldShow('Beta');
	});

	it('should save the copy over its quick filter with the keyboard alone, and leave the keyboard in the toolbar of the view', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Saved by keyboard', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Saved by keyboard', 'Everything').copyToViewFilter('Project');
		await quickFilters.inView('Saved by keyboard', 'Everything').shouldSayItIsEditing('Project');

		await quickFilters.inView('Saved by keyboard', 'Everything').saveCopyOverWithKeyboard();

		await bases.view('Saved by keyboard', 'Everything').shouldHaveNoFilterOfItsOwn();
		await quickFilters.inView('Saved by keyboard', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Saved by keyboard', 'Everything').shouldNotSayItIsEditing();
		// The button the keyboard was on is gone with the edit: the keyboard is not left nowhere.
		await quickFilters.inView('Saved by keyboard', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
	});
});

describe('Renaming a quick filter, deleting it, and choosing which views offer it', () => {
	// As above: one vault and one device for all, each specification starting with neither notes nor switches.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	afterEach(async () => {
		await quickFilters.dismissSaving();
		await quickFilters.dismissList();
		await quickFilters.dismissNotices();
	});

	// AE16
	it('should rename a quick filter without losing its switches', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Renamed', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Renamed', 'Everything').switchOn('Project');
		await bases.view('Renamed', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Renamed', 'Everything').rename('Project', 'Projects');

		await quickFilters.inView('Renamed', 'Everything').shouldShowTogglesFor('Projects');
		await quickFilters.inView('Renamed', 'Everything').shouldShowAsOn('Projects');
		await bases.view('Renamed', 'Everything').shouldShow('Alpha');
		await bases.base('Renamed').shouldDefineQuickFilters({ caption: 'Projects', criteria: 'file.hasTag("project")' });
		await bases.view('Renamed', 'Everything').shouldOffer({ caption: 'Projects', pinned: true });
	});

	it('should refuse to rename a quick filter to the caption of another, whatever its capitals, or to no caption, say so where the caption is asked for, and leave the base as it was', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await bases.create('Taken', {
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
		await bases.view('Taken', 'Everything').shouldShow('Alpha', 'Beta');
		const base = await bases.base('Taken').rememberedAsItIs();

		await quickFilters.inView('Taken', 'Everything').askToRename('Project', 'high');

		await quickFilters.captionQuestion.shouldAskAndSay(/another quick filter "High"/i);
		await quickFilters.captionQuestion.save();
		await quickFilters.captionQuestion.shouldStillAskAndSay(/another quick filter "High"/i);
		// A caption of blanks is no caption.
		await quickFilters.captionQuestion.typeInPlace('  ');
		await quickFilters.captionQuestion.save();
		await quickFilters.captionQuestion.shouldStillAskAndSay(/needs a caption/i);
		await base.shouldBeExactlyAsItWas();

		// The refusal is not the end of it: with a caption no other quick filter has, the same question renames.
		await quickFilters.captionQuestion.typeInPlace('Projects');
		await quickFilters.captionQuestion.shouldAskAndSayNothing();
		await quickFilters.captionQuestion.save();
		await quickFilters.inView('Taken', 'Everything').shouldShowTogglesFor('Projects', 'High');
	});

	it('should rename a quick filter to its own caption with other capitals, and keep it switched on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Capitals', {
			quickFilters: [{ caption: 'project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'project', pinned: true }] }],
		});
		await quickFilters.inView('Capitals', 'Everything').switchOn('project');
		await bases.view('Capitals', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Capitals', 'Everything').askToRename('project', 'Project');
		await quickFilters.captionQuestion.shouldAskAndSayNothing();
		await quickFilters.captionQuestion.save();

		await quickFilters.inView('Capitals', 'Everything').shouldShowTogglesFor('Project');
		await quickFilters.inView('Capitals', 'Everything').shouldShowAsOn('Project');
		await bases.base('Capitals').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		await bases.view('Capitals', 'Everything').shouldShow('Alpha');
	});

	it('should rename nothing, and say why, when the base no longer defines the quick filter by the time its new caption is given', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await bases.create('Gone meanwhile', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Gone meanwhile', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Gone meanwhile', 'Everything').askToRename('Project', 'Projects');
		// While the caption is asked for, the quick filter goes from the base, as it would when the file arrives from another device.
		await bases.base('Gone meanwhile').writeFile({
			quickFilters: [{ caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Everything', offers: [] }],
		});
		const base = await bases.base('Gone meanwhile').rememberedAsItIs();

		await quickFilters.captionQuestion.save();

		await quickFilters.shouldSayInANoticeThatNothingWasRenamed(/no longer defines this quick filter/i);
		await base.shouldBeExactlyAsItWas();
	});

	it('should go on offering a renamed quick filter in every view that offered it, pinned or not as it was and in its place, and switched on wherever it was on', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.createTagged('Beta', 'project');
		await notes.create('Gamma', { priority: 'high' });
		await bases.create('Carried', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'High', pinned: true },
						{ caption: 'Project', pinned: true },
					],
				},
				{
					name: 'Mine',
					offers: [
						{ caption: 'Project', pinned: false },
						{ caption: 'High', pinned: true },
					],
				},
				{ name: 'Others', offers: [{ caption: 'High', pinned: false }] },
			],
		});
		await quickFilters.inView('Carried', 'Everything').switchOn('Project');
		await bases.view('Carried', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Carried').switchTo('Mine');
		await quickFilters.inView('Carried', 'Mine').openList();
		await quickFilters.inView('Carried', 'Mine').chooseFromList('Project');
		await quickFilters.dismissList();
		await bases.view('Carried', 'Mine').shouldShow('Alpha', 'Beta');
		await places.tab('Carried').switchTo('Everything');

		await quickFilters.inView('Carried', 'Everything').rename('Project', 'Projects');

		await quickFilters.inView('Carried', 'Everything').shouldShowAsOn('Projects');
		await bases.view('Carried', 'Everything').shouldOffer({ caption: 'High', pinned: true }, { caption: 'Projects', pinned: true });
		await bases.view('Carried', 'Mine').shouldOffer({ caption: 'Projects', pinned: false }, { caption: 'High', pinned: true });
		await bases.view('Carried', 'Others').shouldOffer({ caption: 'High', pinned: false });
		// The view that was not on screen when the quick filter was renamed has it on as well.
		await places.tab('Carried').switchTo('Mine');
		await quickFilters.inView('Carried', 'Mine').shouldShowAsOn('Projects');
		await bases.view('Carried', 'Mine').shouldShow('Alpha', 'Beta');
		// Not pinned there, it has a toggle for as long as it is on, after the pinned one.
		await quickFilters.inView('Carried', 'Mine').shouldShowTogglesFor('High', 'Projects');
	});

	it('should go on with the edit of a quick filter that is renamed meanwhile, and save its copy over it under its new caption', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Renamed while edited', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Renamed while edited', 'Everything').copyToViewFilter('Project');
		await quickFilters.inView('Renamed while edited', 'Everything').shouldSayItIsEditing('Project');

		await quickFilters.inView('Renamed while edited', 'Everything').rename('Project', 'Projects');

		await quickFilters.inView('Renamed while edited', 'Everything').shouldSayItIsEditing('Projects');
		await quickFilters.inView('Renamed while edited', 'Everything').saveCopyOver('Projects');
		await quickFilters.inView('Renamed while edited', 'Everything').shouldNotSayItIsEditing();
		await bases.base('Renamed while edited').shouldDefineQuickFilters({ caption: 'Projects', criteria: 'file.hasTag("project")' });
		await bases.view('Renamed while edited', 'Everything').shouldHaveNoFilterOfItsOwn();
	});

	// AE17
	it('should forget a deleted quick filter everywhere it was switched on', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await bases.create('Deleted', {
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
				{ name: 'Mine', offers: [{ caption: 'Project', pinned: true }] },
			],
		});
		await quickFilters.inView('Deleted', 'Everything').switchOn('Project');
		await bases.view('Deleted', 'Everything').shouldShow('Alpha');
		await places.tab('Deleted').switchTo('Mine');
		await quickFilters.inView('Deleted', 'Mine').switchOn('Project');
		await bases.view('Deleted', 'Mine').shouldShow('Alpha');

		await quickFilters.inView('Deleted', 'Mine').delete('Project');

		await bases.view('Deleted', 'Mine').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Deleted', 'Mine').shouldShowTogglesFor();
		await places.tab('Deleted').switchTo('Everything');
		await bases.view('Deleted', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Deleted', 'Everything').shouldShowTogglesFor('High');
		await bases.base('Deleted').shouldDefineQuickFilters({ caption: 'High', criteria: 'priority == "high"' });
		await bases.view('Deleted', 'Everything').shouldOffer({ caption: 'High', pinned: true });
		await bases.view('Deleted', 'Mine').shouldOffer();
	});

	it('should start switched off a quick filter defined again with the caption of a deleted one, also in a view that was not on screen when it was deleted', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Defined again', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [
				{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] },
				{ name: 'Mine', offers: [{ caption: 'Project', pinned: true }] },
			],
		});
		await bases.view('Defined again', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Defined again').switchTo('Mine');
		await quickFilters.inView('Defined again', 'Mine').switchOn('Project');
		await bases.view('Defined again', 'Mine').shouldShow('Alpha');
		await places.tab('Defined again').switchTo('Everything');

		await quickFilters.inView('Defined again', 'Everything').delete('Project');
		await bases.base('Defined again').shouldDefineQuickFilters();
		// Defined again before the other view is shown, as when the file arrives from another device.
		await bases.base('Defined again').writeFile({
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [
				{ name: 'Everything', offers: [] },
				{ name: 'Mine', offers: [{ caption: 'Project', pinned: true }] },
			],
		});
		await places.tab('Defined again').switchTo('Mine');

		await quickFilters.inView('Defined again', 'Mine').shouldShowAsOff('Project');
		await bases.view('Defined again', 'Mine').shouldGoOnShowing('Alpha', 'Beta');
	});

	it('should end the edit of a quick filter that is deleted meanwhile, and leave its copy in the filter of the view as a filter like any other', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Deleted while edited', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await quickFilters.inView('Deleted while edited', 'Everything').copyToViewFilter('Project');
		await quickFilters.inView('Deleted while edited', 'Everything').shouldSayItIsEditing('Project');

		await quickFilters.inView('Deleted while edited', 'Everything').delete('Project');

		await bases.base('Deleted while edited').shouldDefineQuickFilters();
		await quickFilters.inView('Deleted while edited', 'Everything').shouldNotSayItIsEditing();
		// What was the copy is the view's own filter now, to be changed or taken out with Bases' own editor.
		await bases.view('Deleted while edited', 'Everything').shouldHaveAsItsOwnFilter({ and: ['file.hasTag("project")'] });
		await bases.view('Deleted while edited', 'Everything').shouldShow('Alpha');
	});

	it('should delete a quick filter with the keyboard alone, after asking with the keyboard where a key pressed without reading deletes nothing', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Deleted by keyboard', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'High', pinned: true },
						{ caption: 'Project', pinned: true },
					],
				},
				{ name: 'Mine', offers: [{ caption: 'Project', pinned: false }] },
			],
		});
		await bases.view('Deleted by keyboard', 'Everything').shouldShow('Alpha', 'Beta');
		const base = await bases.base('Deleted by keyboard').rememberedAsItIs();
		await quickFilters.inView('Deleted by keyboard', 'Everything').openListWithKeyboard();
		await quickFilters.inView('Deleted by keyboard', 'Everything').openActionsWithKeyboardOf('Project');
		await quickFilters.actions.takeWithKeyboard('Delete');

		await quickFilters.deletingQuestion.shouldAskAbout('Project', 2);
		await quickFilters.deletingQuestion.pressTheKeyThatConfirms();
		await base.shouldBeExactlyAsItWas();

		await quickFilters.inView('Deleted by keyboard', 'Everything').openListWithKeyboard();
		await quickFilters.inView('Deleted by keyboard', 'Everything').openActionsWithKeyboardOf('Project');
		await quickFilters.actions.takeWithKeyboard('Delete');
		await quickFilters.deletingQuestion.confirmWithKeyboard();

		await bases.base('Deleted by keyboard').shouldDefineQuickFilters({ caption: 'High', criteria: 'priority == "high"' });
		await quickFilters.inView('Deleted by keyboard', 'Everything').shouldShowTogglesFor('High');
		// The row the keyboard was in has gone with the quick filter: the keyboard is not left nowhere.
		await quickFilters.inView('Deleted by keyboard', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
	});

	it('should return a view to normal when a quick filter that is on is removed from it, and go on narrowing the other views by it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Removed', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [
				{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] },
				{ name: 'Mine', offers: [{ caption: 'Project', pinned: true }] },
			],
		});
		await quickFilters.inView('Removed', 'Everything').switchOn('Project');
		await bases.view('Removed', 'Everything').shouldShow('Alpha');
		await places.tab('Removed').switchTo('Mine');
		await quickFilters.inView('Removed', 'Mine').switchOn('Project');
		await bases.view('Removed', 'Mine').shouldShow('Alpha');

		await quickFilters.inView('Removed', 'Mine').removeFromView('Project');
		await quickFilters.dismissList();

		await bases.view('Removed', 'Mine').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Removed', 'Mine').shouldShowTogglesFor();
		await quickFilters.inView('Removed', 'Mine').shouldOffer();
		await bases.view('Removed', 'Mine').shouldOffer();
		await bases.base('Removed').shouldDefineQuickFilters({ caption: 'Project', criteria: 'file.hasTag("project")' });
		// The other view offers it as before, and goes on being narrowed by it.
		await bases.view('Removed', 'Everything').shouldOffer({ caption: 'Project', pinned: true });
		await places.tab('Removed').switchTo('Everything');
		await quickFilters.inView('Removed', 'Everything').shouldShowAsOn('Project');
		await bases.view('Removed', 'Everything').shouldShow('Alpha');
	});

	it('should give a quick filter a toggle in the view when it is pinned there, and take the toggle away when it is unpinned, keeping it in the list', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.createTagged('Beta', 'project');
		await bases.create('Pinned', {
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
		await quickFilters.inView('Pinned', 'Everything').shouldShowTogglesFor('Project');
		await quickFilters.inView('Pinned', 'Everything').openActionsOf('High');
		await quickFilters.actions.shouldOffer('Pin');
		await quickFilters.actions.shouldNotShow('Unpin');
		await quickFilters.actions.dismiss();
		await quickFilters.dismissList();

		await quickFilters.inView('Pinned', 'Everything').pin('High');

		await quickFilters.inView('Pinned', 'Everything').shouldShowTogglesFor('High', 'Project');
		await bases.view('Pinned', 'Everything').shouldOffer({ caption: 'High', pinned: true }, { caption: 'Project', pinned: true });
		await bases.view('Pinned', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Pinned', 'Everything').unpin('High');

		await quickFilters.inView('Pinned', 'Everything').shouldShowTogglesFor('Project');
		await quickFilters.inView('Pinned', 'Everything').shouldOffer('High', 'Project');
		await bases.view('Pinned', 'Everything').shouldOffer({ caption: 'High', pinned: false }, { caption: 'Project', pinned: true });
	});

	it('should keep the toggle of a quick filter that is unpinned while it is on, until it is switched off', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.createTagged('Beta', 'project');
		await bases.create('Unpinned while on', {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'High', pinned: true },
						{ caption: 'Project', pinned: true },
					],
				},
			],
		});
		await quickFilters.inView('Unpinned while on', 'Everything').switchOn('High');
		await bases.view('Unpinned while on', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('Unpinned while on', 'Everything').unpin('High');

		// It goes on narrowing the view, so it keeps a toggle, after the pinned ones.
		await bases.view('Unpinned while on', 'Everything').shouldOffer({ caption: 'High', pinned: false }, { caption: 'Project', pinned: true });
		await quickFilters.inView('Unpinned while on', 'Everything').shouldShowTogglesFor('Project', 'High');
		await quickFilters.inView('Unpinned while on', 'Everything').shouldShowAsOn('High');
		await bases.view('Unpinned while on', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Unpinned while on', 'Everything').switchOff('High');
		await quickFilters.inView('Unpinned while on', 'Everything').shouldShowTogglesFor('Project');
		await bases.view('Unpinned while on', 'Everything').shouldShow('Alpha', 'Beta');
	});

	it('should add to a view, not pinned, a quick filter its base defines that the view does not offer, and say that it is in the list of the view', async () => {
		await notes.create('Alpha', { tags: ['project'] });
		await notes.create('Beta', { priority: 'high' });
		await bases.create('Added', {
			quickFilters: [
				{ caption: 'High', criteria: 'priority == "high"' },
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'Recent', criteria: 'file.hasTag("recent")' },
			],
			views: [
				{ name: 'Everything', offers: [{ caption: 'High', pinned: true }] },
				{ name: 'Mine', offers: [{ caption: 'Project', pinned: true }] },
			],
		});
		await quickFilters.inView('Added', 'Everything').askToAddToView();
		await quickFilters.adding.shouldOffer('Project', 'Recent');

		await quickFilters.adding.choose('Project');

		await bases.view('Added', 'Everything').shouldOffer({ caption: 'High', pinned: true }, { caption: 'Project', pinned: false });
		await bases.view('Added', 'Mine').shouldOffer({ caption: 'Project', pinned: true });
		await quickFilters.shouldSayInANotice(/"Project" is now in the list of quick filters of this view/);
		// Not pinned, it has no toggle until it is switched on: it is in the list of the view, off.
		await quickFilters.inView('Added', 'Everything').shouldShowTogglesFor('High');
		await quickFilters.inView('Added', 'Everything').shouldOffer('High', 'Project');
		await quickFilters.inView('Added', 'Everything').openList();
		await quickFilters.inView('Added', 'Everything').chooseFromList('Project');
		await quickFilters.dismissList();
		await bases.view('Added', 'Everything').shouldShow('Alpha');
	});

	it('should show adding a quick filter to a view that offers every quick filter of its base as withheld, and say why', async () => {
		await notes.create('Alpha', { tags: ['project'] });
		await bases.create('Nothing to add', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [
				{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] },
				{ name: 'Mine', offers: [] },
			],
		});

		await quickFilters.inView('Nothing to add', 'Everything').openActions();

		await quickFilters.actions.shouldWithhold('Add quick filter to this view', /no other quick filter to add to this view/);
	});

	it('should offer every action on a quick filter and on the view in a view where quick filters are unavailable, but editing and saving, and say why those are withheld', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { tags: ['project'] });
		await bases.create('Managed while unavailable', {
			quickFilters: [
				{ caption: 'High', criteria: 'priority == "high"' },
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
			],
			views: [{ name: 'Everything', offers: [{ caption: 'High', pinned: true }] }],
		});
		await bases.view('Managed while unavailable', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Managed while unavailable').keepEveryNoteWhateverNarrowsIt();
		await quickFilters.inView('Managed while unavailable', 'Everything').switchOn('High');
		await quickFilters.inView('Managed while unavailable', 'Everything').shouldSayTheyAreUnavailable();

		await quickFilters.inView('Managed while unavailable', 'Everything').openActionsOf('High');

		await quickFilters.actions.shouldOffer('Rename', 'Unpin', 'Remove from this view', 'Delete');
		await quickFilters.actions.shouldWithhold('Edit', /unavailable in this view/i);
		await quickFilters.actions.shouldWithhold('Copy to view filter', /unavailable in this view/i);
		await quickFilters.actions.dismiss();
		await quickFilters.dismissList();
		await quickFilters.inView('Managed while unavailable', 'Everything').openActions();
		await quickFilters.actions.shouldOffer('Add quick filter to this view');
		await quickFilters.actions.shouldWithhold('Save filter as quick filter', /unavailable in this view/i);
		await quickFilters.actions.dismiss();
	});
});

describe('Authoring the quick filters of a base written in a note', () => {
	// As above: one vault and one device for all, each specification starting with neither notes nor switches.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	afterEach(async () => {
		await quickFilters.dismissSaving();
		await quickFilters.dismissList();
		await quickFilters.dismissNotices();
	});

	// R25, in each of the two ways a note shows the bases written in it.
	for (const [mode, shown] of [
		['reading', 'shown for reading'],
		['editing', 'shown for editing, with its bases live'],
	] as const) {
		it(`should save the filter of its view as a quick filter into its own block alone, in a note ${shown}`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await notes.createHolding(
				'Home',
				{ text: 'Before the bases.' },
				{ base: { views: [{ name: 'Projects', filter: 'file.hasTag("project")' }] } },
				{ text: 'Between them.' },
				{ base: { views: [{ name: 'Ideas', filter: 'file.hasTag("idea")' }] } },
				{ text: 'After them.' },
			);
			await notes.open('Home', mode);
			await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha');
			const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

			await places.writtenBase(1, { in: 'Home' }).saveFilterAs('Project');

			await places.writtenBase(1, { in: 'Home' }).shouldShowAsOn('Project');
			await places.writtenBase(1, { in: 'Home' }).shouldGoOnShowing('Alpha');
			// As Bases itself saves it: the view loses its filter and gains its choice.
			await notes.note('Home').writtenBase(1).shouldHold({
				quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
				views: [{ type: 'table', name: 'Projects', quickFilters: [{ caption: 'Project', pinned: true }] }],
			});
			await around.shouldBeSurroundedExactlyAsItWas();
		});
	}

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const high = { caption: 'High', criteria: 'priority == "high"' };
	const ownFilter = 'file.basename != "Home"';

	/** A quick filter as a view offers it: by caption, pinned or not. */
	type Offer = { caption: string; pinned: boolean };

	/**
	 * Makes the notes and a note "Home" with two bases written in it, alike: each defines "Project" and
	 * "High", and has one view, "Everything", that offers these. The first is the one changed.
	 */
	async function homeWithTwoBases(offers: Offer[]): Promise<void> {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		const written = { quickFilters: [project, high], views: [{ name: 'Everything', filter: ownFilter, offers }] };
		await notes.createHolding('Home', { text: 'Before the bases.' }, { base: written }, { text: 'Between them.' }, { base: written }, { text: 'After them.' });
	}

	/** What the block of such a base holds, as Bases saves it, with these quick filters defined and offered. */
	function heldAs(quickFilters: { caption: string; criteria: string }[], offers: Offer[]): Record<string, unknown> {
		return { quickFilters, views: [{ type: 'table', name: 'Everything', filters: { and: [ownFilter] }, quickFilters: offers }] };
	}

	// R25: each action changes the block of its base and nothing else of the note. Each runs in one of the two
	// ways a note shows its bases, in turn: the two ways Bases saves a base written in a note.
	it('should rename a quick filter of a base written in a note shown for reading, in its own block alone, and keep it switched on', async () => {
		await homeWithTwoBases([{ caption: 'Project', pinned: true }]);
		await notes.open('Home', 'reading');
		await places.writtenBase(1, { in: 'Home' }).switchOn('Project');
		await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha');
		const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

		await places.writtenBase(1, { in: 'Home' }).rename('Project', 'Projects');

		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Projects');
		await places.writtenBase(1, { in: 'Home' }).shouldShowAsOn('Projects');
		await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha');
		await notes.note('Home').writtenBase(1).shouldHold(heldAs([{ ...project, caption: 'Projects' }, high], [{ caption: 'Projects', pinned: true }]));
		await around.shouldBeSurroundedExactlyAsItWas();
	});

	it('should pin a quick filter in a base written in a note shown for editing, in its own block alone', async () => {
		await homeWithTwoBases([
			{ caption: 'Project', pinned: true },
			{ caption: 'High', pinned: false },
		]);
		await notes.open('Home', 'editing');
		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project');
		const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

		await places.writtenBase(1, { in: 'Home' }).pin('High');

		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project', 'High');
		await notes.note('Home').writtenBase(1).shouldHold(
			heldAs(
				[project, high],
				[
					{ caption: 'Project', pinned: true },
					{ caption: 'High', pinned: true },
				],
			),
		);
		await around.shouldBeSurroundedExactlyAsItWas();
	});

	it('should unpin a quick filter in a base written in a note shown for reading, in its own block alone', async () => {
		await homeWithTwoBases([{ caption: 'Project', pinned: true }]);
		await notes.open('Home', 'reading');
		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project');
		const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

		await places.writtenBase(1, { in: 'Home' }).unpin('Project');

		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor();
		await notes.note('Home').writtenBase(1).shouldHold(heldAs([project, high], [{ caption: 'Project', pinned: false }]));
		await around.shouldBeSurroundedExactlyAsItWas();
	});

	it('should delete a quick filter of a base written in a note shown for editing, in its own block alone', async () => {
		await homeWithTwoBases([
			{ caption: 'Project', pinned: true },
			{ caption: 'High', pinned: true },
		]);
		await notes.open('Home', 'editing');
		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project', 'High');
		const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

		await places.writtenBase(1, { in: 'Home' }).delete('High');

		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project');
		await notes.note('Home').writtenBase(1).shouldHold(heldAs([project], [{ caption: 'Project', pinned: true }]));
		await around.shouldBeSurroundedExactlyAsItWas();
	});

	it('should add a quick filter to the view of a base written in a note shown for reading, in its own block alone', async () => {
		await homeWithTwoBases([{ caption: 'Project', pinned: true }]);
		await notes.open('Home', 'reading');
		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project');
		const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

		await places.writtenBase(1, { in: 'Home' }).addToView('High');

		await notes.note('Home').writtenBase(1).shouldHold(
			heldAs(
				[project, high],
				[
					{ caption: 'Project', pinned: true },
					{ caption: 'High', pinned: false },
				],
			),
		);
		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project');
		await around.shouldBeSurroundedExactlyAsItWas();
	});

	it('should remove a quick filter from the view of a base written in a note shown for editing, in its own block alone', async () => {
		await homeWithTwoBases([
			{ caption: 'Project', pinned: true },
			{ caption: 'High', pinned: true },
		]);
		await notes.open('Home', 'editing');
		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('Project', 'High');
		const around = await notes.note('Home').writtenBase(1).rememberedWithWhatSurroundsIt();

		await places.writtenBase(1, { in: 'Home' }).removeFromView('Project');

		await places.writtenBase(1, { in: 'Home' }).shouldShowTogglesFor('High');
		await notes.note('Home').writtenBase(1).shouldHold(heldAs([project, high], [{ caption: 'High', pinned: true }]));
		await around.shouldBeSurroundedExactlyAsItWas();
	});
});
