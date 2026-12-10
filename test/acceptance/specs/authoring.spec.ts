import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('Making a quick filter from the filter of a view', () => {
	// The specifications here share one vault and one device, which remembers switches. Each starts
	// with the vault empty and no switch remembered, so it finds only what it makes itself.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissSaving();
		await quickFilters.dismissList();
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

	it('should make a quick filter from the filter of a view with the keyboard alone, and leave the keyboard where it was', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('By keyboard', { views: [{ name: 'Everything', filter: 'file.hasTag("project")' }] });
		await bases.view('By keyboard', 'Everything').shouldShow('Alpha');

		await quickFilters.inView('By keyboard', 'Everything').saveFilterWithKeyboardAs('Project');

		await quickFilters.inView('By keyboard', 'Everything').shouldShowAsOn('Project');
		await bases.view('By keyboard', 'Everything').shouldGoOnShowing('Alpha');
		await quickFilters.inView('By keyboard', 'Everything').shouldShowThatTheKeyboardIsOnTheActions();
	});
});
