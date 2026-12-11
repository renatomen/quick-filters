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

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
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

	it('should disable its toggles and show none of them as on', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await bases.create('Disabled', {
			quickFilters: [project, { caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Everything', offers: [...offeringProject, { caption: 'High', pinned: true }] }],
		});
		await quickFilters.inView('Disabled', 'Everything').switchOn('Project');
		await quickFilters.inView('Disabled', 'Everything').shouldShowAsOn('Project');
		await quickFilters.switchOff();
		await places.tab('Disabled').makeNarrowingImpossible();

		await quickFilters.switchBackOn();

		await quickFilters.inView('Disabled', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Disabled', 'Everything').shouldShowAsDisabled('Project', 'High');
		await quickFilters.inView('Disabled', 'Everything').shouldNotShowAsOn('Project');
		await quickFilters.inView('Disabled', 'Everything').shouldNotShowAsOn('High');
	});

	it('should count none of its quick filters as on, on the control of its list, whatever is remembered as on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Counted all the same', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Counted all the same', 'Everything').switchOn('Project');
		await quickFilters.inView('Counted all the same', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
		await quickFilters.switchOff();
		await places.tab('Counted all the same').makeNarrowingImpossible();

		await quickFilters.switchBackOn();

		await quickFilters.inView('Counted all the same', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Counted all the same', 'Everything').shouldShowOnTheListControlThatNoneAreOn();
	});

	it('should leave its switches as they were remembered when one of its disabled toggles is clicked', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Clicked', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Clicked', 'Everything').switchOn('Project');
		await bases.view('Clicked', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('Clicked').makeNarrowingImpossible();
		await quickFilters.switchBackOn();
		await quickFilters.inView('Clicked', 'Everything').shouldSayTheyAreUnavailable();

		await quickFilters.inView('Clicked', 'Everything').clickToggleOf('Project');

		// Opened anew, the base is shown at a place that can be narrowed: what is remembered shows there.
		await bases.close('Clicked');
		await bases.view('Clicked', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Clicked', 'Everything').shouldShowAsOn('Project');
	});

	it('should list none of its quick filters as on, and each as one that cannot be switched', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await bases.create('Listed all the same', {
			quickFilters: [project, { caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Everything', offers: [...offeringProject, { caption: 'High', pinned: false }] }],
		});
		await quickFilters.inView('Listed all the same', 'Everything').switchOn('Project');
		await quickFilters.inView('Listed all the same', 'Everything').shouldShowAsOn('Project');
		await quickFilters.switchOff();
		await places.tab('Listed all the same').makeNarrowingImpossible();
		await quickFilters.switchBackOn();
		await quickFilters.inView('Listed all the same', 'Everything').shouldSayTheyAreUnavailable();

		await quickFilters.inView('Listed all the same', 'Everything').openList();

		await quickFilters.inView('Listed all the same', 'Everything').shouldFindInList('Project', 'High');
		await quickFilters.inView('Listed all the same', 'Everything').shouldListAsUnavailable('Project', 'High');
	});

	it('should show no toggle for a quick filter that is not pinned, though it is remembered as on: nothing is narrowing the view', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta');
		await bases.create('Not shown all the same', {
			quickFilters: [project, { caption: 'High', criteria: 'priority == "high"' }],
			views: [{ name: 'Everything', offers: [...offeringProject, { caption: 'High', pinned: false }] }],
		});
		await quickFilters.inView('Not shown all the same', 'Everything').openList();
		await quickFilters.inView('Not shown all the same', 'Everything').chooseFromList('High');
		await quickFilters.dismissList();
		await bases.view('Not shown all the same', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('Not shown all the same').makeNarrowingImpossible();

		await quickFilters.switchBackOn();

		await quickFilters.inView('Not shown all the same', 'Everything').shouldSayTheyAreUnavailable();
		await bases.view('Not shown all the same', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Not shown all the same', 'Everything').shouldShowTogglesFor('Project');
	});

	it('should leave its switches as they were remembered when one of its quick filters is chosen from its list', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Chosen all the same', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Chosen all the same', 'Everything').switchOn('Project');
		await bases.view('Chosen all the same', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('Chosen all the same').makeNarrowingImpossible();
		await quickFilters.switchBackOn();
		await quickFilters.inView('Chosen all the same', 'Everything').shouldSayTheyAreUnavailable();

		await quickFilters.inView('Chosen all the same', 'Everything').openList();
		await quickFilters.inView('Chosen all the same', 'Everything').chooseFromList('Project');
		await quickFilters.dismissList();

		// Opened anew, the base is shown at a place that can be narrowed: what is remembered shows there.
		await bases.close('Chosen all the same');
		await bases.view('Chosen all the same', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Chosen all the same', 'Everything').shouldShowAsOn('Project');
	});

	it('should leave the toggle off and say that quick filters are unavailable when narrowing is there to be applied and has no effect', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Without effect', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await bases.view('Without effect', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Without effect').leaveNarrowingWithoutEffect();
		await places.tab('Without effect').watchForSignals();

		await quickFilters.inView('Without effect', 'Everything').switchOn('Project');

		// The view has run again since the switch, and still shows both notes.
		await places.tab('Without effect').shouldHaveDrawn('Everything', 'Alpha', 'Beta');
		await quickFilters.inView('Without effect', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Without effect', 'Everything').shouldNotShowAsOn('Project');
	});

	it('should list its quick filters as unavailable, in the list one of them was chosen from, when narrowing is there to be applied and has no effect', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Without effect from the list', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await bases.view('Without effect from the list', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Without effect from the list').leaveNarrowingWithoutEffect();
		await places.tab('Without effect from the list').watchForSignals();
		await quickFilters.inView('Without effect from the list', 'Everything').openList();

		await quickFilters.inView('Without effect from the list', 'Everything').chooseFromList('Project');

		await quickFilters.inView('Without effect from the list', 'Everything').shouldListAsUnavailable('Project');
		await quickFilters.dismissList();
		await places.tab('Without effect from the list').shouldHaveDrawn('Everything', 'Alpha', 'Beta');
		await quickFilters.inView('Without effect from the list', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Without effect from the list', 'Everything').shouldNotShowAsOn('Project');
	});

	it('should leave the toggle off and say that quick filters are unavailable when narrowing is applied and the notes it leaves do not reach the view', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Not received', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await bases.view('Not received', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Not received').keepEveryNoteWhateverNarrowsIt();
		await places.tab('Not received').watchForSignals();

		await quickFilters.inView('Not received', 'Everything').switchOn('Project');

		// The view has run again since the switch, and still shows both notes.
		await places.tab('Not received').shouldHaveDrawn('Everything', 'Alpha', 'Beta');
		await quickFilters.inView('Not received', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Not received', 'Everything').shouldShowAsDisabled('Project');
		await quickFilters.inView('Not received', 'Everything').shouldNotShowAsOn('Project');
	});

	it('should stop showing its toggle as on and say that quick filters are unavailable once it draws notes that are not narrowed', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Later', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Later', 'Everything').switchOn('Project');
		await bases.view('Later', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Later', 'Everything').shouldShowAsOn('Project');
		await places.tab('Later').keepEveryNoteWhateverNarrowsIt();
		await places.tab('Later').watchForSignals();

		// Nothing is switched; the view just works out its notes again, as it does when a note is made.
		await notes.create('Gamma');

		await bases.view('Later', 'Everything').shouldShow('Alpha', 'Beta', 'Gamma');
		await quickFilters.inView('Later', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Later', 'Everything').shouldShowAsDisabled('Project');
		await quickFilters.inView('Later', 'Everything').shouldNotShowAsOn('Project');
		await places.tab('Later').shouldComeToRest();
	});

	describe('and says so', () => {
		// Quick filters say a thing in passing once for as long as they run. So each specification here
		// has them start anew, with no notice of an earlier specification left on screen.
		beforeEach(async () => {
			await quickFilters.switchOff();
			await quickFilters.switchBackOn();
			await quickFilters.dismissNotices();
		});

		it('should say so in a notice, and go on saying so in the view once the notice has gone', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Reason', {
				quickFilters: [project],
				views: [{ name: 'Everything', offers: offeringProject }],
			});
			await bases.view('Reason', 'Everything').shouldShow('Alpha', 'Beta');
			await places.tab('Reason').keepEveryNoteWhateverNarrowsIt();

			await quickFilters.inView('Reason', 'Everything').switchOn('Project');

			await quickFilters.shouldSayInANoticeThatTheyAreUnavailable();
			await quickFilters.dismissNotices();
			await quickFilters.shouldShowNoNotice();
			await quickFilters.inView('Reason', 'Everything').shouldSayTheyAreUnavailable();
		});

		it('should raise the notice once, not again for the next view that cannot be narrowed', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			const offering = { quickFilters: [project], views: [{ name: 'Everything', offers: offeringProject }] };
			await bases.create('First', offering);
			await bases.view('First', 'Everything').shouldShow('Alpha', 'Beta');
			await places.tab('First').keepEveryNoteWhateverNarrowsIt();
			await quickFilters.inView('First', 'Everything').switchOn('Project');
			await quickFilters.shouldSayInANoticeThatTheyAreUnavailable();
			await quickFilters.dismissNotices();
			await bases.create('Second', offering);
			await bases.view('Second', 'Everything').shouldShow('Alpha', 'Beta');
			await places.tab('Second').keepEveryNoteWhateverNarrowsIt();

			await quickFilters.inView('Second', 'Everything').switchOn('Project');

			await quickFilters.inView('Second', 'Everything').shouldSayTheyAreUnavailable();
			await quickFilters.shouldShowNoNotice();
		});
	});

	it('should let a disabled toggle be reached with the keyboard, and have the toggle say why it cannot be switched', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Keyboard', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await bases.view('Keyboard', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Keyboard').keepEveryNoteWhateverNarrowsIt();
		await quickFilters.inView('Keyboard', 'Everything').switchOn('Project');
		await quickFilters.inView('Keyboard', 'Everything').shouldShowAsDisabled('Project');

		await quickFilters.inView('Keyboard', 'Everything').shouldLetKeyboardReach('Project');

		await quickFilters.inView('Keyboard', 'Everything').shouldDescribeAsUnavailable('Project');
	});

	it('should apply the remembered switch once narrowing can be applied again', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Back again', {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: offeringProject }],
		});
		await quickFilters.inView('Back again', 'Everything').switchOn('Project');
		await bases.view('Back again', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('Back again').makeNarrowingImpossible();
		await quickFilters.switchBackOn();
		await quickFilters.inView('Back again', 'Everything').shouldSayTheyAreUnavailable();
		await bases.view('Back again', 'Everything').shouldShow('Alpha', 'Beta');

		await places.tab('Back again').makeNarrowingPossibleAgain();
		// Nothing tells quick filters; the view just works out its notes again, as it does when a note is made.
		await notes.createTagged('Gamma', 'project');

		await bases.view('Back again', 'Everything').shouldShow('Alpha', 'Gamma');
		await quickFilters.inView('Back again', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Back again', 'Everything').shouldNotSayTheyAreUnavailable();
	});
});

describe('A view Obsidian has not worked out yet', () => {
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	const offeringProject = {
		quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
		views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
	};

	it('should draw a remembered toggle as applying in a base opened behind another tab, and as on once that tab is shown', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Behind', offeringProject);
		await quickFilters.inView('Behind', 'Everything').switchOn('Project');
		await quickFilters.inView('Behind', 'Everything').shouldShowAsOn('Project');
		await bases.close('Behind');
		await notes.open('Beta', 'reading');

		await bases.openBehind('Behind');

		await quickFilters.inTabBehind('Behind').shouldHoldAsApplying('Project');
		await places.tab('Behind').bringToFront();
		await bases.view('Behind', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Behind', 'Everything').shouldShowAsOn('Project');
	});

	it('should show a remembered switch as on in a base restored behind another tab, once that tab is shown', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Restored', offeringProject);
		await quickFilters.inView('Restored', 'Everything').switchOn('Project');
		await quickFilters.inView('Restored', 'Everything').shouldShowAsOn('Project');
		await notes.open('Beta', 'reading');
		await places.restoreTabsAsAtStartup();
		// Until its tab is shown, Obsidian makes nothing of such a base: there is no toolbar to hold a toggle.
		await places.tab('Restored').shouldHaveNoLiveView();

		await places.tab('Restored').bringToFront();

		await bases.view('Restored', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Restored', 'Everything').shouldShowAsOn('Project');
	});

	it('should list a quick filter that is switched on as applying, not as on, until the view is seen narrowed by it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Listed while held back', offeringProject);
		await bases.view('Listed while held back', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Listed while held back').holdBackWorkingOutItsNotes();
		await quickFilters.inView('Listed while held back', 'Everything').switchOn('Project');

		await quickFilters.inView('Listed while held back', 'Everything').openList();

		await quickFilters.inView('Listed while held back', 'Everything').shouldListAsApplying('Project');
		await quickFilters.dismissList();
		await places.tab('Listed while held back').workOutItsNotesAgain();
		await bases.view('Listed while held back', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Listed while held back', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Listed while held back', 'Everything').openList();
		await quickFilters.inView('Listed while held back', 'Everything').shouldListAsOn('Project');
	});

	it('should show a quick filter that is not pinned as applying, once it is switched on, until the view is seen narrowed by it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Shown while held back', {
			quickFilters: offeringProject.quickFilters,
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: false }] }],
		});
		await bases.view('Shown while held back', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Shown while held back').holdBackWorkingOutItsNotes();
		await quickFilters.inView('Shown while held back', 'Everything').openList();

		await quickFilters.inView('Shown while held back', 'Everything').chooseFromList('Project');
		await quickFilters.dismissList();

		await quickFilters.inView('Shown while held back', 'Everything').shouldShowTogglesFor('Project');
		await quickFilters.inView('Shown while held back', 'Everything').shouldShowAsApplying('Project');
		await places.tab('Shown while held back').workOutItsNotesAgain();
		await bases.view('Shown while held back', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Shown while held back', 'Everything').shouldShowAsOn('Project');
	});

	it('should not count a quick filter as on, on the control of the list, until the view is seen narrowed by it', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Counted while held back', offeringProject);
		await bases.view('Counted while held back', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Counted while held back').holdBackWorkingOutItsNotes();

		await quickFilters.inView('Counted while held back', 'Everything').switchOn('Project');

		await quickFilters.inView('Counted while held back', 'Everything').shouldShowAsApplying('Project');
		await quickFilters.inView('Counted while held back', 'Everything').shouldShowOnTheListControlThatNoneAreOn();
		await places.tab('Counted while held back').workOutItsNotesAgain();
		await bases.view('Counted while held back', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Counted while held back', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
	});

	it('should switch a quick filter off again when its toggle is clicked while it is drawn as applying', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Held back', offeringProject);
		await bases.view('Held back', 'Everything').shouldShow('Alpha', 'Beta');
		await places.tab('Held back').holdBackWorkingOutItsNotes();
		await quickFilters.inView('Held back', 'Everything').switchOn('Project');
		await quickFilters.inView('Held back', 'Everything').shouldShowAsApplying('Project');

		await quickFilters.inView('Held back', 'Everything').clickToggleOf('Project');

		await quickFilters.inView('Held back', 'Everything').shouldShowAsOff('Project');
		await places.tab('Held back').workOutItsNotesAgain();
		await bases.view('Held back', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Held back', 'Everything').shouldShowAsOff('Project');
		// Opened anew, the base shows what is remembered: nothing switched on.
		await bases.close('Held back');
		await bases.view('Held back', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Held back', 'Everything').shouldShowAsOff('Project');
	});
});

describe('Switching quick filters off altogether', () => {
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	it('should leave every narrowed view showing all its notes, with nothing of quick filters left in it', async () => {
		const offeringProjectInOneView = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		};
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('In the background', offeringProjectInOneView);
		await bases.create('In front', offeringProjectInOneView);
		for (const base of ['In the background', 'In front']) {
			await quickFilters.inView(base, 'Everything').switchOn('Project');
			await bases.view(base, 'Everything').shouldShow('Alpha');
			await quickFilters.inView(base, 'Everything').shouldShowAsOn('Project');
		}

		await quickFilters.switchOff();

		for (const base of ['In front', 'In the background']) {
			await bases.view(base, 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView(base, 'Everything').shouldShowTogglesFor();
			await places.tab(base).shouldHoldNothingOfQuickFilters();
		}
	});

	it('should leave no list of quick filters open', async () => {
		await bases.create('With its list open', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.open('With its list open');
		await quickFilters.inView('With its list open', 'Everything').openList();
		await quickFilters.inView('With its list open', 'Everything').shouldFindInList('Project');

		await quickFilters.switchOff();

		await quickFilters.shouldShowNoList();
		// A list that stayed open all the same must not lie over what the next specification does.
		await quickFilters.dismissList();
	});

	describe('while something else works on top of what narrowed a view', () => {
		const offeringProject = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		};

		it('should leave the view showing its notes as the other thing leaves them, now and when it draws again', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await notes.createTagged('Delta', 'project');
			await bases.create('Under another', offeringProject);
			await quickFilters.inView('Under another', 'Everything').switchOn('Project');
			await bases.view('Under another', 'Everything').shouldShow('Alpha', 'Delta');
			await places.tab('Under another').haveSomethingElseLeaveOut('Delta');
			await bases.view('Under another', 'Everything').shouldShow('Alpha');

			await quickFilters.switchOff();

			await bases.view('Under another', 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView('Under another', 'Everything').shouldShowTogglesFor();
			await notes.create('Gamma');
			await bases.view('Under another', 'Everything').shouldShow('Alpha', 'Beta', 'Gamma');
		});

		it('should narrow the view once, by what is switched on now, when quick filters are switched on again', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await notes.createTagged('Delta', 'project');
			await bases.create('On again', offeringProject);
			await quickFilters.inView('On again', 'Everything').switchOn('Project');
			await bases.view('On again', 'Everything').shouldShow('Alpha', 'Delta');
			await places.tab('On again').haveSomethingElseLeaveOut('Delta');
			await quickFilters.switchOff();
			await bases.view('On again', 'Everything').shouldShow('Alpha', 'Beta');

			await quickFilters.switchBackOn();

			await bases.view('On again', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('On again', 'Everything').shouldShowAsOn('Project');
			await quickFilters.inView('On again', 'Everything').switchOff('Project');
			await bases.view('On again', 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView('On again', 'Everything').shouldNotShowAsOn('Project');
		});
	});
});

describe('A quick filter whose criteria Bases cannot understand', () => {
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	// Bases cannot read these criteria: a bracket is not closed.
	const broken = { caption: 'Broken', criteria: 'file.hasTag("project"' };
	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };

	// AE18
	it('should be marked invalid in a view that offers it, and not be switched on there', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Invalid', {
			quickFilters: [broken],
			views: [{ name: 'Everything', offers: [{ caption: 'Broken', pinned: true }] }],
		});

		await quickFilters.inView('Invalid', 'Everything').shouldShowAsInvalid('Broken');
		await quickFilters.inView('Invalid', 'Everything').clickToggleOf('Broken');
		await bases.view('Invalid', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Invalid', 'Everything').shouldShowAsInvalid('Broken');
		await quickFilters.inView('Invalid', 'Everything').openList();
		await quickFilters.inView('Invalid', 'Everything').shouldListAsInvalid('Broken');
		await quickFilters.inView('Invalid', 'Everything').chooseFromList('Broken');
		await bases.view('Invalid', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Invalid', 'Everything').shouldListAsInvalid('Broken');
		await quickFilters.inView('Invalid', 'Everything').shouldNotSayTheyAreUnavailable();
	});

	it('should be marked invalid, with what Bases says of its criteria, when they call a function Bases does not have', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Unknown function', {
			quickFilters: [{ caption: 'Broken', criteria: 'file.noSuchFunction()' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Broken', pinned: true }] }],
		});

		await quickFilters.inView('Unknown function', 'Everything').shouldShowAsInvalid('Broken', { saying: /noSuchFunction/ });
		await quickFilters.inView('Unknown function', 'Everything').clickToggleOf('Broken');
		await bases.view('Unknown function', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Unknown function', 'Everything').shouldShowAsInvalid('Broken');
	});

	it('should be listed as invalid, and not be switched on from the list, when its criteria are a group Bases refuses to read', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		// Written by hand: a group says how its conditions go together with "and", "or" or "not", and this one says "all".
		await bases.createHolding('Refused group', {
			quickFilters: [{ caption: 'Broken', criteria: { all: ['file.hasTag("project")'] } }],
			views: [{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'Broken', pinned: false }] }],
		});

		await quickFilters.inView('Refused group', 'Everything').openList();
		await quickFilters.inView('Refused group', 'Everything').shouldListAsInvalid('Broken');
		await quickFilters.inView('Refused group', 'Everything').chooseFromList('Broken');
		await bases.view('Refused group', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Refused group', 'Everything').shouldListAsInvalid('Broken');
	});

	it('should leave the other quick filters of the view working', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Others work', {
			quickFilters: [broken, project],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Broken', pinned: true },
						{ caption: 'Project', pinned: true },
					],
				},
			],
		});
		await quickFilters.inView('Others work', 'Everything').shouldShowAsInvalid('Broken');

		await quickFilters.inView('Others work', 'Everything').switchOn('Project');

		await bases.view('Others work', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Others work', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Others work', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
		await quickFilters.inView('Others work', 'Everything').shouldShowAsInvalid('Broken');
		await quickFilters.inView('Others work', 'Everything').switchOff('Project');
		await bases.view('Others work', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Others work', 'Everything').shouldShowAsOff('Project');
	});

	it('should not apply a switch remembered for it, and apply it again once its criteria are mended', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		const offeringProjectAs = (criteria: string) => ({
			quickFilters: [{ caption: 'Project', criteria }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.create('Became invalid', offeringProjectAs('file.hasTag("project")'));
		await quickFilters.inView('Became invalid', 'Everything').switchOn('Project');
		await bases.view('Became invalid', 'Everything').shouldShow('Alpha');
		await bases.close('Became invalid');

		// As a hand edit or a sync brings it: the bracket is no longer closed.
		await bases.base('Became invalid').writeFile(offeringProjectAs('file.hasTag("project"'));

		await bases.view('Became invalid', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Became invalid', 'Everything').shouldShowAsInvalid('Project');
		await quickFilters.inView('Became invalid', 'Everything').shouldShowOnTheListControlThatNoneAreOn();
		await bases.close('Became invalid');
		await bases.base('Became invalid').writeFile(offeringProjectAs('file.hasTag("project")'));
		await bases.view('Became invalid', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Became invalid', 'Everything').shouldShowAsOn('Project');
	});

	it('should let a user on the keyboard alone read on its toggle why it is invalid', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Read by keyboard', {
			quickFilters: [broken],
			views: [{ name: 'Everything', offers: [{ caption: 'Broken', pinned: true }] }],
		});
		await quickFilters.inView('Read by keyboard', 'Everything').shouldShowAsInvalid('Broken');

		await quickFilters.inView('Read by keyboard', 'Everything').shouldLetKeyboardReadWhyInvalid('Broken', /cannot read its criteria/);
	});

	// Criteria Bases reads and fails to apply are found out only on a note: a view with none cannot show them.
	it('should be marked invalid once notes its criteria fail on come into a view where it was switched on, and leave the view narrowed by the others alone', async () => {
		await bases.create('Notes come later', {
			// A base with no filter lists every file of the vault, its own file among them.
			filter: 'file.ext == "md"',
			quickFilters: [{ caption: 'Broken', criteria: 'file.noSuchFunction()' }, project],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Broken', pinned: true },
						{ caption: 'Project', pinned: true },
					],
				},
			],
		});
		await bases.view('Notes come later', 'Everything').shouldShow();
		await quickFilters.inView('Notes come later', 'Everything').switchOn('Broken');
		await quickFilters.inView('Notes come later', 'Everything').switchOn('Project');
		await quickFilters.inView('Notes come later', 'Everything').shouldShowAsOn('Project');

		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');

		await bases.view('Notes come later', 'Everything').shouldGoOnShowing('Alpha');
		await quickFilters.inView('Notes come later', 'Everything').shouldShowAsInvalid('Broken', { saying: /noSuchFunction/ });
		await quickFilters.inView('Notes come later', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Notes come later', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
	});

	it('should not apply a switch remembered for it in a base opened behind another tab, once the tab is shown and its criteria fail on the notes of the view', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		const offeringProjectAs = (criteria: string) => ({
			quickFilters: [{ caption: 'Project', criteria }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.create('Failing behind', offeringProjectAs('file.hasTag("project")'));
		await quickFilters.inView('Failing behind', 'Everything').switchOn('Project');
		await bases.view('Failing behind', 'Everything').shouldShow('Alpha');
		await bases.close('Failing behind');
		// As a hand edit or a sync brings it: Bases reads these criteria, and has no such function to apply.
		await bases.base('Failing behind').writeFile(offeringProjectAs('file.noSuchFunction()'));
		await notes.open('Beta', 'reading');
		// Bases works out the notes of a tab behind only once it is shown.
		await bases.openBehind('Failing behind');

		await places.tab('Failing behind').bringToFront();

		await bases.view('Failing behind', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Failing behind', 'Everything').shouldShowAsInvalid('Project', { saying: /noSuchFunction/ });
		await quickFilters.inView('Failing behind', 'Everything').shouldShowOnTheListControlThatNoneAreOn();
		await bases.close('Failing behind');
		await bases.base('Failing behind').writeFile(offeringProjectAs('file.hasTag("project")'));
		await bases.view('Failing behind', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Failing behind', 'Everything').shouldShowAsOn('Project');
	});
});


describe('A view whose quick filters Bases has no means to judge', () => {
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	afterEach(async () => {
		await quickFilters.dismissList();
	});

	const broken = { caption: 'Broken', criteria: 'file.hasTag("project"' };
	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringBoth = [
		{ caption: 'Broken', pinned: true },
		{ caption: 'Project', pinned: true },
	];

	it('should be unavailable, and mark none of its quick filters invalid, when Bases has no evaluator for criteria', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('No evaluator', {
			quickFilters: [broken, project],
			views: [{ name: 'Everything', offers: offeringBoth }],
		});
		await quickFilters.inView('No evaluator', 'Everything').switchOn('Project');
		await bases.view('No evaluator', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('No evaluator').takeTheEvaluatorAway();

		await quickFilters.switchBackOn();

		await bases.view('No evaluator', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('No evaluator', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('No evaluator', 'Everything').shouldDescribeAsUnavailable('Broken');
		await quickFilters.inView('No evaluator', 'Everything').shouldDescribeAsUnavailable('Project');
		await quickFilters.inView('No evaluator', 'Everything').openList();
		await quickFilters.inView('No evaluator', 'Everything').shouldListAsUnavailable('Broken', 'Project');
	});

	it('should be unavailable, and mark none of its quick filters invalid, when Bases fails to judge any criteria, the simplest included', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Failing evaluator', {
			quickFilters: [broken, project],
			views: [{ name: 'Everything', offers: offeringBoth }],
		});
		await quickFilters.inView('Failing evaluator', 'Everything').switchOn('Project');
		await bases.view('Failing evaluator', 'Everything').shouldShow('Alpha');
		await quickFilters.switchOff();
		await places.tab('Failing evaluator').makeTheEvaluatorFail();

		await quickFilters.switchBackOn();

		await bases.view('Failing evaluator', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Failing evaluator', 'Everything').shouldSayTheyAreUnavailable();
		await quickFilters.inView('Failing evaluator', 'Everything').shouldDescribeAsUnavailable('Broken');
		await quickFilters.inView('Failing evaluator', 'Everything').shouldDescribeAsUnavailable('Project');
		await quickFilters.inView('Failing evaluator', 'Everything').openList();
		await quickFilters.inView('Failing evaluator', 'Everything').shouldListAsUnavailable('Broken', 'Project');
	});
});

describe('A quick filter whose criteria name a property no note has', () => {
	// A notice an earlier specification raised may still be on screen: this one looks for none.
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
		await quickFilters.dismissNotices();
	});

	it('should not be marked invalid, and leave the view with no notes when it is switched on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		// Bases reads these criteria, and no note has the property, so no note meets them.
		await bases.create('Unknown property', {
			quickFilters: [{ caption: 'Nowhere', criteria: 'nosuchprop == 1' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Nowhere', pinned: true }] }],
		});
		await quickFilters.inView('Unknown property', 'Everything').shouldShowAsOff('Nowhere');

		await quickFilters.inView('Unknown property', 'Everything').switchOn('Nowhere');

		await bases.view('Unknown property', 'Everything').shouldShowNoNotesAndNoProblem();
		await quickFilters.inView('Unknown property', 'Everything').shouldShowAsOn('Nowhere');
	});
});

describe('A view where its quick filters cannot be shown', () => {
	beforeEach(async () => {
		await quickFilters.switchBackOn();
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// The toolbars a specification hid would hide the toggles of the next.
	afterEach(async () => {
		await vault.showTheToolbarOfEveryBaseAgain();
	});

	const offeringProject = {
		quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
		views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
	};

	// AE27
	it('should show its normal results, with "Project" remembered as on, where the toolbar of the base is hidden', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Out of sight', offeringProject);
		await quickFilters.inView('Out of sight', 'Everything').switchOn('Project');
		await bases.view('Out of sight', 'Everything').shouldShow('Alpha');
		await bases.close('Out of sight');
		await vault.hideTheToolbarOfEveryBase();

		await bases.open('Out of sight');

		await bases.view('Out of sight', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Out of sight', 'Everything').shouldShowTogglesFor();
	});

	it('should show its normal results, and no toggle, once the toolbar of the base is hidden while it is on screen', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Hidden in front', offeringProject);
		await quickFilters.inView('Hidden in front', 'Everything').switchOn('Project');
		await bases.view('Hidden in front', 'Everything').shouldShow('Alpha');

		await vault.hideTheToolbarOfEveryBase();

		await bases.view('Hidden in front', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Hidden in front', 'Everything').shouldShowTogglesFor();
	});

	it('should show its normal results where it is embedded in a note, once the toolbar of the base is hidden', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Hidden in a note', {
			quickFilters: offeringProject.quickFilters,
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Hidden in a note' });
		await notes.open('Home', 'reading');
		await places.embed('Hidden in a note', { in: 'Home' }).switchOn('Project');
		await places.embed('Hidden in a note', { in: 'Home' }).shouldShow('Alpha');

		await vault.hideTheToolbarOfEveryBase();

		await places.embed('Hidden in a note', { in: 'Home' }).shouldShow('Alpha', 'Beta');
		await places.embed('Hidden in a note', { in: 'Home' }).shouldShowTogglesFor();
	});

	it('should keep "Project" switched on, and narrow by it again, once the toolbar of the base is shown again', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Back in sight', offeringProject);
		await quickFilters.inView('Back in sight', 'Everything').switchOn('Project');
		await bases.view('Back in sight', 'Everything').shouldShow('Alpha');
		await bases.close('Back in sight');
		await vault.hideTheToolbarOfEveryBase();
		await bases.open('Back in sight');
		await bases.view('Back in sight', 'Everything').shouldShow('Alpha', 'Beta');

		await vault.showTheToolbarOfEveryBaseAgain();

		await bases.view('Back in sight', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Back in sight', 'Everything').shouldShowAsOn('Project');
	});
});

describe('A view whose toolbar quick filters cannot find', () => {
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A toolbar marked otherwise would keep the toggles of every later specification out of it.
	afterEach(async () => {
		await devices.runTheReleaseOfTheRunAgain();
	});

	// KTD4: the fallback row stands in for a toolbar whose markup changed in a release.
	it('should show its toggles in a row of their own, and narrow by "Project" once it is switched on there', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await devices.runAReleaseThatMarksTheToolbarOfBasesOtherwise();
		await bases.create('Toolbar unknown', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Toolbar unknown', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Toolbar unknown', 'Everything').shouldShowTogglesFor('Project');

		await quickFilters.inView('Toolbar unknown', 'Everything').switchOn('Project');

		await bases.view('Toolbar unknown', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Toolbar unknown', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Toolbar unknown', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
	});
});
