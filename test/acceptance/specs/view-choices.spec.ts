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

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const high = { caption: 'High', criteria: 'priority == "high"' };
	const low = { caption: 'Low', criteria: 'priority == "low"' };
	const offeringHighUnpinned = {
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

	describe('Setting up several quick filters in one list', () => {
		const filters = quickFilters.inView('Choices', 'Everything');
		const medium = { caption: 'Medium', criteria: 'priority == "medium"' };
		const lower = { caption: 'Lower', criteria: 'priority == "lower"' };
		const choices = [{ caption: 'High', pinned: false }, { caption: 'Medium', pinned: false }];

		beforeEach(async () => {
			await notes.create('Alpha', { priority: 'high' });
			await bases.create('Choices', {
				quickFilters: [high, medium, low, lower],
				views: [{ name: 'Everything', offers: choices }],
			});
			await filters.openList();
		});

		// AE53
		it('should let me remove High and Medium in one visit to This view', async () => {
			await filters.removeFromView('High');
			await filters.shouldFindInList('Medium');
			await filters.removeFromView('Medium');
			await filters.shouldSayInListThatNoQuickFiltersMatch();
			await filters.searchEntireBase();
			await filters.shouldOfferToAdd('High');
			await filters.shouldOfferToAdd('Medium');
		});

		// AE56
		it('should choose Medium by keyboard after removing High from the list', async () => {
			await filters.removeFromView('High');
			await filters.shouldFindInList('Medium');
			await filters.pressTheKeyThatChoosesFromList();
			await filters.shouldListAsOn('Medium');
		});

		// AE54
		it('should offer High to add back in the same search across the base', async () => {
			await filters.searchEntireBase();
			await filters.searchListFor('High');
			await filters.removeFromView('High');
			await filters.shouldOfferToAdd('High');
			await filters.shouldFindInList('High');
			await bases.view('Choices', 'Everything').shouldOffer({ caption: 'Medium', pinned: false });
		});

		// AE50
		it('should let me add Low and Lower in the same search across the base', async () => {
			await filters.searchEntireBase();
			await filters.searchListFor('Low');
			await filters.addFromCard('Low');
			await filters.shouldShowAdded('Low');
			await filters.shouldOfferToAdd('Lower');
			await filters.addFromCard('Lower');
			await filters.shouldShowAdded('Lower');
			await filters.shouldFindInList('Low', 'Lower');
			await bases.view('Choices', 'Everything').shouldOffer(
				...choices, { caption: 'Low', pinned: false }, { caption: 'Lower', pinned: false },
			);
		});

		// AE52
		it('should keep both cards marked Added when I add Low and Lower in quick succession', async () => {
			await filters.searchEntireBase();
			await filters.shouldOfferToAdd('Lower');
			await filters.addTogether('Low', 'Lower');
			await filters.shouldShowAdded('Lower');
			await filters.shouldShowAdded('Low');
		});

		// AE51
		it('should let me pin High and Medium and unpin High before dismissing the list', async () => {
			await filters.pinFromCard('High');
			await filters.shouldShowPin('High', true);
			await filters.pinFromCard('Medium');
			await filters.shouldShowPin('Medium', true);
			await filters.pinFromCard('High');
			await filters.shouldShowPin('High', false);
			await quickFilters.dismissList();
			await quickFilters.shouldShowNoList();
			await filters.shouldShowTogglesFor('Medium');
		});
	});

	describe('Browsing filter cards', () => {
		const filters = quickFilters.inView('Cards', 'Everything');
		const { draft, preview } = quickFilters;
		beforeEach(async () => {
			await notes.create('Alpha', { priority: 'high' });
			await notes.create('Beta', { priority: 'low' });
			await bases.create('Cards', { ...offeringHighUnpinned, quickFilters: [project, high, low] });
			await bases.view('Cards', 'Everything').shouldShow('Alpha', 'Beta');
			await filters.openList();
		});

		afterEach(async () => {
			await preview.cancelIfOpen();
		});

		async function inspectLow(): Promise<void> {
			await filters.searchEntireBase();
			await filters.inspectCard('Low');
			await filters.shouldShowQuery(low.criteria);
		}

		// AE44
		it('should let me edit or duplicate Low without adding it to this view', async () => {
			await inspectLow();
			await filters.shouldOfferInInspector('Edit', 'Duplicate');
		});

		// AE49
		it('should show a synced assignment to Inbox in the open inspector', async () => {
			await inspectLow();
			await filters.shouldShowAvailability('Base only');
			const drawn = await places.tab('Cards').rememberedAsDrawn();
			await bases.base('Cards').writeFile({
				quickFilters: [project, high, low],
				views: [...offeringHighUnpinned.views, { name: 'Inbox', offers: [{ caption: 'Low', pinned: false }] }],
			});
			await drawn.shouldBeDrawnAgain();
			await filters.shouldShowAvailability('Inbox');
		});

		// AE45
		it('should leave the base untouched when I cancel an edit of Low in the inspector', async () => {
			const original = await bases.base('Cards').rememberedAsItIs();
			await inspectLow();
			await filters.takeInspectorAction('Edit');
			await draft.describe('Can wait');
			await preview.shouldMatch('Beta');
			await preview.cancel();
			await original.shouldBeExactlyAsItWas();
		});

		async function describeLow(): Promise<void> {
			await inspectLow();
			await filters.takeInspectorAction('Edit');
			await draft.describe('Can wait');
			await draft.saveChanges();
		}

		// AE46
		it('should show the edited description of Low when I search the entire base', async () => {
			await describeLow();
			await filters.openList();
			await filters.searchEntireBase();
			await filters.shouldDescribe('Low', 'Can wait');
		});

		// AE47
		it('should still offer only Project and High here after editing Low', async () => {
			await describeLow();
			await bases.view('Cards', 'Everything').shouldOffer({ caption: 'Project', pinned: true }, { caption: 'High', pinned: false });
		});

		// AE48
		it('should offer Later here and keep Low in the base alone when I duplicate Low', async () => {
			await inspectLow();
			await filters.takeInspectorAction('Duplicate');
			await draft.name('Later');
			await preview.shouldMatch('Beta');
			await draft.create();
			await bases.view('Cards', 'Everything').shouldOffer(
				{ caption: 'Project', pinned: true },
				{ caption: 'High', pinned: false },
				{ caption: 'Later', pinned: true },
			);
		});

		// AE33
		it('should offer to search this view or the entire base', async () => {
			await filters.shouldOfferScopes('This view', 'Entire base');
		});

		// AE34
		it('should find only Low as available to add when widening a search for Low', async () => {
			await filters.searchListFor('Low');
			await filters.shouldSayInListThatNoQuickFiltersMatch();
			await filters.searchEntireBase();
			await filters.shouldFindInList('Low');
			await filters.shouldOfferToAdd('Low');
		});

		// AE35
		it('should add Low to Everything unpinned from its card', async () => {
			await filters.searchEntireBase();
			await filters.addFromCard('Low');
			await bases.view('Cards', 'Everything').shouldOffer(
				{ caption: 'Project', pinned: true },
				{ caption: 'High', pinned: false },
				{ caption: 'Low', pinned: false },
			);
		});

		// AE36
		it('should give High a pill when I pin it from its card', async () => {
			await filters.pinFromCard('High');
			await bases.view('Cards', 'Everything').shouldOffer({ caption: 'Project', pinned: true }, { caption: 'High', pinned: true });
			await filters.shouldShowTogglesFor('Project', 'High');
		});

		// AE37
		it('should show the exact priority query when I inspect High', async () => {
			await filters.inspectCard('High');
			await filters.shouldShowQuery('priority == "high"');
		});

		// AE38
		it('should keep both notes visible when I inspect High', async () => {
			await filters.inspectCard('High');
			await filters.shouldShowQuery('priority == "high"');
			await quickFilters.dismissList();
			await bases.view('Cards', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		});
	});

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

		it('should be a pill of its caption alone, outlined when off and filled when on, so that on is told by more than colour', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Marked', pinningProjectOnly);
			await bases.view('Marked', 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView('Marked', 'Everything').shouldBeDrawnAsAPill('Project');
			await quickFilters.inView('Marked', 'Everything').shouldBeOutlined('Project');

			await quickFilters.inView('Marked', 'Everything').switchOn('Project');

			await quickFilters.inView('Marked', 'Everything').shouldShowAsOn('Project');
			await quickFilters.inView('Marked', 'Everything').shouldBeDrawnAsAPill('Project');
			await quickFilters.inView('Marked', 'Everything').shouldBeFilled('Project');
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

		it('should go on narrowing a view by a quick filter that was switched on there and is no longer pinned, until it is switched off in the list', async () => {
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

			// The view still offers the quick filter, and it is still switched on there: the view is narrowed
			// as it was left, and shows what narrows it.
			await bases.view('Unpinned later', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Unpinned later', 'Everything').shouldShowTogglesFor('High', 'Project');
			await quickFilters.inView('Unpinned later', 'Everything').shouldShowAsOn('Project');
			await bases.base('Unpinned later').shouldShowNoProblem();
			// It is switched off where a quick filter that is not pinned is found: in the list.
			await quickFilters.inView('Unpinned later', 'Everything').openList();
			await quickFilters.inView('Unpinned later', 'Everything').chooseFromList('Project');
			await quickFilters.dismissList();
			await bases.view('Unpinned later', 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView('Unpinned later', 'Everything').shouldShowTogglesFor('High');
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

	it('should offer a quick filter added to the file of its base by hand in a view that stays open', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.create('Beta', { priority: 'low' });
		const pinning = (...captions: string[]) => ({
			quickFilters: [project, high],
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await bases.create('Added by hand', { ...pinning('Project'), quickFilters: [project] });
		await quickFilters.inView('Added by hand', 'Everything').shouldShowTogglesFor('Project');

		// As someone who edits the file of the base by hand does, or a device that syncs it, with the view open and laid out as it was.
		await bases.base('Added by hand').writeFile(pinning('Project', 'High'));

		await quickFilters.inView('Added by hand', 'Everything').shouldShowTogglesFor('Project', 'High');
		await quickFilters.inView('Added by hand', 'Everything').switchOn('High');
		await bases.view('Added by hand', 'Everything').shouldShow('Alpha');
	});

	describe('in the list of the view', () => {
		// "High" is offered without a toggle, among many others.
		const offeringMany = {
			quickFilters: [
				project,
				low,
				{ caption: 'Waiting', criteria: 'status == "waiting"' },
				{ caption: 'Someday', criteria: 'status == "someday"' },
				high,
				{ caption: 'Blocked', criteria: 'status == "blocked"' },
				{ caption: 'Urgent', criteria: 'file.hasTag("urgent")' },
				{ caption: 'Due soon', criteria: 'file.hasTag("due")' },
			],
			views: [
				{
					name: 'Everything',
					offers: [
						{ caption: 'Project', pinned: true },
						{ caption: 'Low', pinned: false },
						{ caption: 'Waiting', pinned: false },
						{ caption: 'Someday', pinned: false },
						{ caption: 'High', pinned: false },
						{ caption: 'Blocked', pinned: false },
						{ caption: 'Urgent', pinned: true },
						{ caption: 'Due soon', pinned: false },
					],
				},
			],
		};

		// AE11
		it('should be found by a part of their caption, among many others', async () => {
			await bases.create('Many', offeringMany);
			await bases.open('Many');

			await quickFilters.inView('Many', 'Everything').openList();
			await quickFilters.inView('Many', 'Everything').searchListFor('hi');

			await quickFilters.inView('Many', 'Everything').shouldFindInList('High');
		});

		// AE31
		it('should find only High when I type hi directly from the toolbar', async () => {
			await bases.create('Direct search', offeringMany);
			await bases.open('Direct search');
			const filters = quickFilters.inView('Direct search', 'Everything');
			await filters.searchFromToolbar('hi');
			await filters.shouldFindInList('High');
		});

		// AE11, with the keyboard alone
		it('should be found with the keyboard alone, which is on the control of the list again once the list is dismissed', async () => {
			await bases.create('Many by keys', offeringMany);
			await bases.open('Many by keys');

			await quickFilters.inView('Many by keys', 'Everything').openListWithKeyboard();
			await quickFilters.inView('Many by keys', 'Everything').searchListFor('hi');

			await quickFilters.inView('Many by keys', 'Everything').shouldFindInList('High');
			await quickFilters.dismissList();
			await quickFilters.inView('Many by keys', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
		});

		it('should be switched on when chosen from the list, which narrows the view', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Chosen', offeringHighUnpinned);
			await bases.view('Chosen', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');

			await quickFilters.inView('Chosen', 'Everything').openList();
			await quickFilters.inView('Chosen', 'Everything').searchListFor('hi');
			await quickFilters.inView('Chosen', 'Everything').chooseFromList('High');

			await bases.view('Chosen', 'Everything').shouldShow('Alpha');
		});

		it('should be switched on from the list with the keyboard alone', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Chosen by keys', offeringHighUnpinned);
			await bases.view('Chosen by keys', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');

			await quickFilters.inView('Chosen by keys', 'Everything').openListWithKeyboard();
			await quickFilters.inView('Chosen by keys', 'Everything').chooseFromListWithKeyboard('High');

			await bases.view('Chosen by keys', 'Everything').shouldShow('Alpha');
		});

		it('should be switched on two at a time, in one opening of the list', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await notes.create('Gamma', { priority: 'high' });
			await bases.create('Two at once', offeringHighUnpinned);
			await bases.view('Two at once', 'Everything').shouldShow('Alpha', 'Beta', 'Delta', 'Gamma');
			await quickFilters.inView('Two at once', 'Everything').openList();

			await quickFilters.inView('Two at once', 'Everything').chooseFromList('Project');
			await quickFilters.inView('Two at once', 'Everything').chooseFromList('High');

			await quickFilters.inView('Two at once', 'Everything').shouldListAsOn('Project', 'High');
			await quickFilters.dismissList();
			await bases.view('Two at once', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Two at once', 'Everything').shouldShowAsOn('Project');
		});

		it('should be switched on two at a time, and one of them off again, with the keyboard alone in one opening of the list', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await notes.create('Gamma', { priority: 'high' });
			await bases.create('Two at once by keys', offeringHighUnpinned);
			await bases.view('Two at once by keys', 'Everything').shouldShow('Alpha', 'Beta', 'Delta', 'Gamma');
			await quickFilters.inView('Two at once by keys', 'Everything').openListWithKeyboard();

			await quickFilters.inView('Two at once by keys', 'Everything').chooseFromListWithKeyboard('Project');
			await quickFilters.inView('Two at once by keys', 'Everything').chooseFromListWithKeyboard('High');

			await quickFilters.inView('Two at once by keys', 'Everything').shouldListAsOn('Project', 'High');
			await bases.view('Two at once by keys', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Two at once by keys', 'Everything').chooseFromListWithKeyboard('High');
			await quickFilters.inView('Two at once by keys', 'Everything').shouldListAsOff('High');
			await quickFilters.inView('Two at once by keys', 'Everything').shouldListAsOn('Project');
			await quickFilters.dismissList();
			await bases.view('Two at once by keys', 'Everything').shouldShow('Alpha', 'Delta');
			await quickFilters.inView('Two at once by keys', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
		});

		it('should not be found, nor anything changed, by a search that matches none of them: the list says that no quick filters match', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('No match', offeringHighUnpinned);
			await quickFilters.inView('No match', 'Everything').switchOn('Project');
			await bases.view('No match', 'Everything').shouldShow('Alpha', 'Delta');
			await quickFilters.inView('No match', 'Everything').openList();

			await quickFilters.inView('No match', 'Everything').searchListFor('zebra');

			await quickFilters.inView('No match', 'Everything').shouldFindInList();
			await quickFilters.inView('No match', 'Everything').shouldSayInListThatNoQuickFiltersMatch();
			// The key that chooses has nothing to choose.
			await quickFilters.inView('No match', 'Everything').pressTheKeyThatChoosesFromList();
			await quickFilters.inView('No match', 'Everything').shouldSayInListThatNoQuickFiltersMatch();
			await quickFilters.dismissList();
			await bases.view('No match', 'Everything').shouldGoOnShowing('Alpha', 'Delta');
			await quickFilters.inView('No match', 'Everything').shouldShowAsOn('Project');
			await quickFilters.inView('No match', 'Everything').openList();
			await quickFilters.inView('No match', 'Everything').shouldListAsOn('Project');
			await quickFilters.inView('No match', 'Everything').shouldListAsOff('High');
		});

		it('should be listed, pinned or not, each as on or as off', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Listed', {
				quickFilters: [project, high, low],
				views: [
					{
						name: 'Everything',
						offers: [
							{ caption: 'Project', pinned: true },
							{ caption: 'High', pinned: false },
							{ caption: 'Low', pinned: false },
						],
					},
				],
			});
			await quickFilters.inView('Listed', 'Everything').switchOn('Project');
			await bases.view('Listed', 'Everything').shouldShow('Alpha', 'Delta');
			await quickFilters.inView('Listed', 'Everything').openList();
			await quickFilters.inView('Listed', 'Everything').chooseFromList('High');
			await quickFilters.dismissList();
			await bases.view('Listed', 'Everything').shouldShow('Alpha');

			await quickFilters.inView('Listed', 'Everything').openList();

			await quickFilters.inView('Listed', 'Everything').shouldFindInList('Project', 'High', 'Low');
			await quickFilters.inView('Listed', 'Everything').shouldListAsOn('Project', 'High');
			await quickFilters.inView('Listed', 'Everything').shouldListAsOff('Low');
		});

		it('should keep the keyboard on the control of the list when the base is changed, with the keyboard, to another view', async () => {
			await bases.create('Keys to the list', {
				quickFilters: [project, high],
				views: [
					{ name: 'First', offers: [{ caption: 'Project', pinned: true }] },
					{ name: 'Second', offers: [{ caption: 'High', pinned: false }] },
				],
			});
			await bases.open('Keys to the list');
			await quickFilters.inView('Keys to the list', 'First').openListWithKeyboard();
			await quickFilters.dismissList();
			await quickFilters.inView('Keys to the list', 'First').shouldShowThatTheKeyboardIsOnTheListControl();

			await places.tab('Keys to the list').switchToWithKeyboard('Second');

			await quickFilters.inView('Keys to the list', 'Second').shouldShowTogglesFor();
			await quickFilters.inView('Keys to the list', 'Second').shouldShowThatTheKeyboardIsOnTheListControl();
		});

		// A list closes when a view is drawn anew only when what the view offers changed (owner decision of 2026-12-12).
		describe('when the view is drawn anew while the list is open', () => {
			const laidOutAs = (layout: 'table' | 'cards') => ({
				quickFilters: [project, high],
				views: [
					{
						name: 'Everything',
						layout,
						offers: [
							{ caption: 'Project', pinned: true },
							{ caption: 'High', pinned: false },
						],
					},
				],
			});

			it('should stay open, with the same quick filters as they were, when nothing the view offers changed', async () => {
				await notes.createTagged('Alpha', 'project');
				await bases.create('List over a change', laidOutAs('table'));
				await bases.open('List over a change');
				await quickFilters.inView('List over a change', 'Everything').openList();
				await quickFilters.inView('List over a change', 'Everything').chooseFromList('Project');
				await quickFilters.inView('List over a change', 'Everything').shouldListAsOn('Project');
				const drawn = await places.tab('List over a change').rememberedAsDrawn();

				// As a sync brings it from another device: the view laid out another way, and nothing else.
				await bases.base('List over a change').writeFile(laidOutAs('cards'));
				await drawn.shouldBeDrawnAgain();

				await quickFilters.inView('List over a change', 'Everything').shouldFindInList('Project', 'High');
				await quickFilters.inView('List over a change', 'Everything').shouldListAsOn('Project');
				await quickFilters.inView('List over a change', 'Everything').shouldListAsOff('High');
			});

			it('should keep the actions of a quick filter open in it, and take the one chosen', async () => {
				await bases.create('Actions over a change', laidOutAs('table'));
				await bases.open('Actions over a change');
				await quickFilters.inView('Actions over a change', 'Everything').openActionsOf('Project');
				const drawn = await places.tab('Actions over a change').rememberedAsDrawn();

				await bases.base('Actions over a change').writeFile(laidOutAs('cards'));
				await drawn.shouldBeDrawnAgain();

				await quickFilters.actions.shouldOffer('Unpin');
				await quickFilters.actions.takeWithKeyboard('Unpin');
				await bases.view('Actions over a change', 'Everything').shouldOffer({ caption: 'Project', pinned: false }, { caption: 'High', pinned: false });
			});

			it('should not be left open when what the view offers changed', async () => {
				await bases.create('Offer over a change', laidOutAs('table'));
				await bases.open('Offer over a change');
				await quickFilters.inView('Offer over a change', 'Everything').openList();
				await quickFilters.inView('Offer over a change', 'Everything').shouldFindInList('Project', 'High');

				// As a hand writes it in the file: one more quick filter, offered in the view.
				await bases.base('Offer over a change').writeFile({
					quickFilters: [project, high, low],
					views: [
						{
							name: 'Everything',
							offers: [
								{ caption: 'Project', pinned: true },
								{ caption: 'High', pinned: false },
								{ caption: 'Low', pinned: false },
							],
						},
					],
				});

				await quickFilters.shouldShowNoList();
			});
		});
	});

	describe('that are switched on and not pinned', () => {
		// AE12
		it('should be shown in the view, as what is narrowing it', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Shown while on', offeringHighUnpinned);
			await quickFilters.inView('Shown while on', 'Everything').shouldShowTogglesFor('Project');
			await quickFilters.inView('Shown while on', 'Everything').openList();

			await quickFilters.inView('Shown while on', 'Everything').chooseFromList('High');
			await quickFilters.dismissList();

			await bases.view('Shown while on', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Shown while on', 'Everything').shouldShowTogglesFor('Project', 'High');
			await quickFilters.inView('Shown while on', 'Everything').shouldShowAsOn('High');
			await quickFilters.inView('Shown while on', 'Everything').shouldBeFilled('High');
			await quickFilters.inView('Shown while on', 'Everything').shouldShowAsOff('Project');
		});

		it('should be switched off with a click on its toggle there, which restores the view and takes the toggle out of it', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Switched off there', offeringHighUnpinned);
			await quickFilters.inView('Switched off there', 'Everything').openList();
			await quickFilters.inView('Switched off there', 'Everything').chooseFromList('High');
			await quickFilters.dismissList();
			await bases.view('Switched off there', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Switched off there', 'Everything').shouldShowTogglesFor('Project', 'High');

			await quickFilters.inView('Switched off there', 'Everything').switchOff('High');

			await bases.view('Switched off there', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
			await quickFilters.inView('Switched off there', 'Everything').shouldShowTogglesFor('Project');
			// It is still offered, where it was found.
			await quickFilters.inView('Switched off there', 'Everything').openList();
			await quickFilters.inView('Switched off there', 'Everything').shouldListAsOff('High');
		});

		it('should be switched off with the keyboard alone, which is on the control of the list once the toggle is gone', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Switched off by keys', offeringHighUnpinned);
			await quickFilters.inView('Switched off by keys', 'Everything').openListWithKeyboard();
			await quickFilters.inView('Switched off by keys', 'Everything').chooseFromListWithKeyboard('High');
			await quickFilters.dismissList();
			await bases.view('Switched off by keys', 'Everything').shouldShow('Alpha');

			await quickFilters.inView('Switched off by keys', 'Everything').switchWithKeyboard('High');

			await bases.view('Switched off by keys', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
			await quickFilters.inView('Switched off by keys', 'Everything').shouldShowTogglesFor('Project');
			await quickFilters.inView('Switched off by keys', 'Everything').shouldShowThatTheKeyboardIsOnTheListControl();
		});

		it('should be taken out of the view when it is switched off in the list', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await bases.create('Switched off in the list', offeringHighUnpinned);
			await quickFilters.inView('Switched off in the list', 'Everything').openList();
			await quickFilters.inView('Switched off in the list', 'Everything').chooseFromList('High');
			await quickFilters.inView('Switched off in the list', 'Everything').shouldListAsOn('High');
			await quickFilters.inView('Switched off in the list', 'Everything').shouldShowTogglesFor('Project', 'High');

			await quickFilters.inView('Switched off in the list', 'Everything').chooseFromList('High');
			await quickFilters.dismissList();

			await bases.view('Switched off in the list', 'Everything').shouldShow('Alpha', 'Beta');
			await quickFilters.inView('Switched off in the list', 'Everything').shouldShowTogglesFor('Project');
		});

		it('should be counted, with the pinned ones that are on, on the control of the list', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await notes.create('Delta', { tags: ['project'], priority: 'low' });
			await bases.create('Counted', offeringHighUnpinned);
			await bases.view('Counted', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
			await quickFilters.inView('Counted', 'Everything').shouldShowOnTheListControlThatNoneAreOn();

			await quickFilters.inView('Counted', 'Everything').switchOn('Project');
			await bases.view('Counted', 'Everything').shouldShow('Alpha', 'Delta');
			await quickFilters.inView('Counted', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
			await quickFilters.inView('Counted', 'Everything').openList();
			await quickFilters.inView('Counted', 'Everything').chooseFromList('High');
			await quickFilters.dismissList();
			await bases.view('Counted', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Counted', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(2);

			await quickFilters.inView('Counted', 'Everything').switchOff('Project');
			await quickFilters.inView('Counted', 'Everything').switchOff('High');

			await bases.view('Counted', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
			await quickFilters.inView('Counted', 'Everything').shouldShowOnTheListControlThatNoneAreOn();
		});

		it('should be shown after the pinned ones, in the order the view offers them', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await bases.create('In order', {
				quickFilters: [low, project, high],
				views: [
					{
						name: 'Everything',
						offers: [
							{ caption: 'Low', pinned: false },
							{ caption: 'High', pinned: false },
							{ caption: 'Project', pinned: true },
						],
					},
				],
			});
			await quickFilters.inView('In order', 'Everything').openList();

			await quickFilters.inView('In order', 'Everything').chooseFromList('High');
			await quickFilters.inView('In order', 'Everything').chooseFromList('Low');
			await quickFilters.dismissList();

			await quickFilters.inView('In order', 'Everything').shouldShowTogglesFor('Project', 'Low', 'High');
		});

		it('should be shown in a base opened anew, where it is remembered as on', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta');
			await bases.create('Shown again', offeringHighUnpinned);
			await quickFilters.inView('Shown again', 'Everything').openList();
			await quickFilters.inView('Shown again', 'Everything').chooseFromList('High');
			await quickFilters.dismissList();
			await bases.view('Shown again', 'Everything').shouldShow('Alpha');

			await bases.close('Shown again');

			await bases.view('Shown again', 'Everything').shouldShow('Alpha');
			await quickFilters.inView('Shown again', 'Everything').shouldShowTogglesFor('Project', 'High');
			await quickFilters.inView('Shown again', 'Everything').shouldShowAsOn('High');
		});

		it('should keep the keyboard on its toggle when the file of the base changes underneath and it is no longer pinned', async () => {
			const offering = (layout: 'table' | 'cards', highPinned: boolean) => ({
				quickFilters: [project, high],
				views: [
					{
						name: 'Everything',
						layout,
						offers: [
							{ caption: 'High', pinned: highPinned },
							{ caption: 'Project', pinned: true },
						],
					},
				],
			});
			await bases.create('Unpinned underneath', offering('table', true));
			await quickFilters.inView('Unpinned underneath', 'Everything').switchWithKeyboard('High');
			await quickFilters.inView('Unpinned underneath', 'Everything').shouldShowThatTheKeyboardIsOn('High');

			// As a sync brings it from another device: the view laid out another way, and "High" still offered and no longer pinned.
			await bases.base('Unpinned underneath').writeFile(offering('cards', false));

			await quickFilters.inView('Unpinned underneath', 'Everything').shouldShowTogglesFor('Project', 'High');
			await quickFilters.inView('Unpinned underneath', 'Everything').shouldShowThatTheKeyboardIsOn('High');
		});
	});

	describe('when the base is changed through Bases itself', () => {
		const offeringProject = {
			quickFilters: [project],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		};

		// AE19
		it('should still offer "Project" as pinned after the sort order of the view is changed through Bases', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Sorted', offeringProject);
			await quickFilters.inView('Sorted', 'Everything').shouldShowTogglesFor('Project');

			await bases.view('Sorted', 'Everything').sortByNoteName();

			await bases.view('Sorted', 'Everything').shouldOffer({ caption: 'Project', pinned: true });
			await quickFilters.inView('Sorted', 'Everything').shouldShowTogglesFor('Project');
			// Opened anew, the view is drawn from the file as Bases wrote it.
			await bases.close('Sorted');
			await quickFilters.inView('Sorted', 'Everything').shouldOffer('Project');
			await quickFilters.inView('Sorted', 'Everything').shouldShowTogglesFor('Project');
		});

		it('should still define "Project" after a column is added to the view through Bases', async () => {
			await notes.create('Alpha', { tags: ['project'], priority: 'high' });
			await notes.create('Beta', { priority: 'low' });
			await bases.create('Column added', offeringProject);
			await quickFilters.inView('Column added', 'Everything').shouldShowTogglesFor('Project');

			await bases.view('Column added', 'Everything').showColumn('priority');

			await bases.base('Column added').shouldDefineQuickFilters(project);
			await bases.view('Column added', 'Everything').shouldOffer({ caption: 'Project', pinned: true });
			// Opened anew, the view is drawn from the file as Bases wrote it, and "Project" narrows it as it is defined.
			await bases.close('Column added');
			await quickFilters.inView('Column added', 'Everything').switchOn('Project');
			await bases.view('Column added', 'Everything').shouldShow('Alpha');
		});

		// Its choices live in its own entry, which Bases renames with it (U2).
		it('should still offer its quick filters, with their toggles, in a view renamed through Bases, in the tab it was renamed in', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('View renamed', offeringProject);
			await quickFilters.inView('View renamed', 'Everything').shouldShowTogglesFor('Project');

			await bases.view('View renamed', 'Everything').renameTo('All notes');

			await bases.view('View renamed', 'All notes').shouldOffer({ caption: 'Project', pinned: true });
			await quickFilters.inView('View renamed', 'All notes').shouldShowTogglesFor('Project');
			await quickFilters.inView('View renamed', 'All notes').switchOn('Project');
			await bases.view('View renamed', 'All notes').shouldShow('Alpha');
		});

		// Bases holds the base in memory and saves it to its file about two seconds after the change.
		it('should offer its quick filters under its new name at once, with no gap, in a view renamed through Bases', async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Renamed at once', offeringProject);
			await quickFilters.inView('Renamed at once', 'Everything').shouldShowTogglesFor('Project');

			await bases.view('Renamed at once', 'Everything').renameToWithoutWaitingForBasesToSave('All notes');

			await quickFilters.inView('Renamed at once', 'All notes').shouldShowTogglesWithoutAGapFor('Project');
			await bases.view('Renamed at once', 'All notes').shouldOffer({ caption: 'Project', pinned: true });
			await quickFilters.inView('Renamed at once', 'All notes').switchOn('Project');
			await bases.view('Renamed at once', 'All notes').shouldShow('Alpha');
		});
	});
});
