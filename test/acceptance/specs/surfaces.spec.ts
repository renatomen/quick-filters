import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('A base embedded in a note', () => {
	// The specifications here share one vault and one device, which remembers switches. Each starts
	// with the vault empty and no switch remembered, so its views show only the notes it makes itself.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringProject = [{ caption: 'Project', pinned: true }];
	const high = { caption: 'High', criteria: 'priority == "high"' };

	// AE21, in each of the two ways a note shows the bases embedded in it.
	for (const [mode, shown] of [
		['reading', 'shown for reading'],
		['editing', 'shown for editing, with its embeds live'],
	] as const) {
		it(`should offer the same quick filters as the base itself, in a note ${shown}: "Project" switched on there shows only the project notes`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Embedded', {
				quickFilters: [project],
				views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
			});
			await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Embedded' });
			await notes.open('Home', mode);
			await places.embed('Embedded', { in: 'Home' }).shouldShow('Alpha', 'Beta');

			await places.embed('Embedded', { in: 'Home' }).switchOn('Project');

			await places.embed('Embedded', { in: 'Home' }).shouldShow('Alpha');
		});

		// A note draws what is far down only as it comes on screen.
		it(`should offer the same quick filters in a base embedded far down a note ${shown}, once the note is scrolled to it`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create('Further down', {
				quickFilters: [project],
				views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
			});
			await notes.createHolding('Home', { text: manyScreensOfText }, { embed: 'Further down' });
			await notes.open('Home', mode);
			await notes.scrollToEnd('Home');
			await places.embed('Further down', { in: 'Home' }).shouldShow('Alpha', 'Beta');

			await places.embed('Further down', { in: 'Home' }).switchOn('Project');

			await places.embed('Further down', { in: 'Home' }).shouldShow('Alpha');
		});
	}

	it('should offer the quick filters of the view an embed names', async () => {
		await notes.create('Alpha', { priority: 'high' });
		await notes.create('Beta', { priority: 'low' });
		await bases.create('Two views', {
			quickFilters: [project, high],
			views: [
				{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject },
				{ name: 'By priority', filter: 'file.basename != "Home"', offers: [{ caption: 'High', pinned: true }] },
			],
		});
		await notes.createHolding('Home', { text: 'The second view of the base, embedded:' }, { embed: 'Two views', view: 'By priority' });

		await notes.open('Home', 'reading');

		await places.embed('Two views', { in: 'Home' }).shouldHaveLiveView('By priority', 'reading');
		await places.embed('Two views', { in: 'Home' }).shouldShowTogglesFor('High');
		await places.embed('Two views', { in: 'Home' }).switchOn('High');
		await places.embed('Two views', { in: 'Home' }).shouldShow('Alpha');
	});

	// KTD6: two embeds of one base in one note are one place.
	it('should share the switches of two embeds of one base in one note, and narrow both', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Twice', {
			quickFilters: [project],
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
		});
		await notes.createHolding('Home', { text: 'Once:' }, { embed: 'Twice' }, { text: 'And again:' }, { embed: 'Twice' });
		await notes.open('Home', 'reading');
		await places.embed('Twice', { in: 'Home' }).shouldShowInEach('Alpha', 'Beta');

		await places.embed('Twice', { in: 'Home', which: 1 }).switchOn('Project');

		await places.embed('Twice', { in: 'Home' }).shouldShowInEach('Alpha');
		await places.embed('Twice', { in: 'Home' }).shouldShowAsOnInEach('Project');
	});

	// AE26
	it("should keep an embedded view's switches separate from the base's own tab", async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Apart', {
			quickFilters: [project],
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Apart' });
		await notes.open('Home', 'reading');

		await places.embed('Apart', { in: 'Home' }).switchOn('Project');
		await places.embed('Apart', { in: 'Home' }).shouldShow('Alpha');

		await bases.open('Apart');
		await bases.view('Apart', 'Everything').shouldGoOnShowing('Alpha', 'Beta');
		await quickFilters.inView('Apart', 'Everything').shouldShowAsOff('Project');
	});

	it('should leave the same base embedded in another note showing its normal results', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Elsewhere', {
			quickFilters: [project],
			views: [{ name: 'Everything', filter: 'file.basename != "Home" && file.basename != "Away"', offers: offeringProject }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Elsewhere' });
		await notes.createHolding('Away', { text: 'The same base, embedded:' }, { embed: 'Elsewhere' });
		await notes.open('Home', 'reading');
		await places.embed('Elsewhere', { in: 'Home' }).switchOn('Project');
		await places.embed('Elsewhere', { in: 'Home' }).shouldShow('Alpha');

		await notes.open('Away', 'reading');

		await places.embed('Elsewhere', { in: 'Away' }).shouldGoOnShowing('Alpha', 'Beta');
	});

	it('should still have "Project" switched on in an embedded view once its note is closed and opened again', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Remembered', {
			quickFilters: [project],
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Remembered' });
		await notes.open('Home', 'reading');
		await places.embed('Remembered', { in: 'Home' }).switchOn('Project');
		await places.embed('Remembered', { in: 'Home' }).shouldShow('Alpha');

		await notes.close('Home');
		await notes.open('Home', 'reading');

		await places.embed('Remembered', { in: 'Home' }).shouldShow('Alpha');
		await places.embed('Remembered', { in: 'Home' }).shouldShowAsOn('Project');
	});

	it('should not have a quick filter come back on in an embedded view once it was removed from the view and added to it again, while the note was closed', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Back again', {
			quickFilters: [project],
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Back again' });
		await notes.open('Home', 'reading');
		await places.embed('Back again', { in: 'Home' }).switchOn('Project');
		await places.embed('Back again', { in: 'Home' }).shouldShow('Alpha');
		await notes.close('Home');
		await bases.open('Back again');
		await quickFilters.inView('Back again', 'Everything').removeFromView('Project');
		await quickFilters.dismissList();
		await bases.view('Back again', 'Everything').shouldOffer();
		await quickFilters.inView('Back again', 'Everything').addToView('Project');
		await bases.view('Back again', 'Everything').shouldOffer({ caption: 'Project', pinned: false });

		await notes.open('Home', 'reading');

		await places.embed('Back again', { in: 'Home' }).shouldGoOnShowing('Alpha', 'Beta');
	});

	// Bases writes a change made in an embed a second later, and tells nobody that it is waiting: an action taken
	// meanwhile is made in the base the embed holds as well, so that the embed's own save carries it.
	it('should lose neither change when a quick filter is unpinned in the tab of a base right after the base was sorted where it is embedded', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Changed twice', {
			quickFilters: [project],
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Changed twice' });
		await notes.open('Home', 'reading');
		await bases.openBehind('Changed twice');
		await places.embed('Changed twice', { in: 'Home' }).shouldShow('Alpha', 'Beta');

		// Bases writes a change made in an embed a second after it is made.
		await places.embed('Changed twice', { in: 'Home' }).sortByNoteNameAndGoStraightOn();
		await places.tab('Changed twice').bringToFront();
		await quickFilters.inView('Changed twice', 'Everything').unpin('Project');

		// The sort reaches the file last, from the embed: by then the file holds the unpinning as well.
		await bases.view('Changed twice', 'Everything').shouldHaveASortOrder();
		await bases.view('Changed twice', 'Everything').shouldOffer({ caption: 'Project', pinned: false });
	});

	// A list closes when a view is drawn anew only when it is the list of that view (owner decision of 2026-12-12).
	it('should leave the list of quick filters of a base in a pane beside it open, as it was, when a base embedded in the note is drawn anew', async () => {
		await notes.createTagged('Alpha', 'project');
		const embedded = (offers: { caption: string; pinned: boolean }[]) => ({
			quickFilters: [project, high],
			views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers }],
		});
		await bases.create('Embedded beside', embedded(offeringProject));
		await bases.create('Listed beside', { quickFilters: [project], views: [{ name: 'Everything', offers: offeringProject }] });
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Embedded beside' });
		await notes.open('Home', 'reading');
		await places.embed('Embedded beside', { in: 'Home' }).shouldShow('Alpha');
		await bases.openBeside('Listed beside');
		await quickFilters.inView('Listed beside', 'Everything').openList();
		await quickFilters.inView('Listed beside', 'Everything').shouldFindInList('Project');
		const drawn = await places.embed('Embedded beside', { in: 'Home' }).rememberedAsDrawn();

		// As a sync brings it from another device: the embedded base offers one more quick filter.
		await bases.base('Embedded beside').writeFile(embedded([...offeringProject, { caption: 'High', pinned: false }]));
		await drawn.shouldBeDrawnAgain();

		await quickFilters.inView('Listed beside', 'Everything').shouldFindInList('Project');
	});

	// R24: the same authoring actions as the base itself (owner decision of 2026-12-12).
	it('should offer to change the quick filters of the base where it is embedded', async () => {
		await notes.createTagged('Alpha', 'project');
		await bases.create('From here too', {
			quickFilters: [project, high],
			views: [{ name: 'Projects', filter: 'file.hasTag("project")', offers: [{ caption: 'Project', pinned: false }] }],
		});
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'From here too' });
		await notes.open('Home', 'reading');

		await places.embed('From here too', { in: 'Home' }).openActions();

		await quickFilters.actions.shouldOffer('Save filter as quick filter', 'Add quick filter to this view');
		await quickFilters.actions.dismiss();
	});

	it('should save the filter of a view as a quick filter to the file of the base where it is embedded, and keep a sort made there just before', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Saved from an embed', { views: [{ name: 'Projects', filter: 'file.hasTag("project")' }] });
		await notes.createHolding('Home', { text: 'The base, embedded:' }, { embed: 'Saved from an embed' });
		await notes.open('Home', 'reading');
		await places.embed('Saved from an embed', { in: 'Home' }).shouldShow('Alpha');

		// Bases writes a change made in an embed a second after it is made.
		await places.embed('Saved from an embed', { in: 'Home' }).sortByNoteNameAndGoStraightOn();
		await places.embed('Saved from an embed', { in: 'Home' }).saveFilterAs('Project');

		await places.embed('Saved from an embed', { in: 'Home' }).shouldShowAsOn('Project');
		await places.embed('Saved from an embed', { in: 'Home' }).shouldGoOnShowing('Alpha');
		await bases.base('Saved from an embed').shouldDefineQuickFilters(project);
		await bases.view('Saved from an embed', 'Projects').shouldOffer({ caption: 'Project', pinned: true });
		await bases.view('Saved from an embed', 'Projects').shouldHaveNoFilterOfItsOwn();
		await bases.view('Saved from an embed', 'Projects').shouldHaveASortOrder();
	});
});

describe('A base written in a note', () => {
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const offeringProject = [{ caption: 'Project', pinned: true }];

	// AE23, in each of the two ways a note shows the bases written in it.
	for (const [mode, shown] of [
		['reading', 'shown for reading'],
		['editing', 'shown for editing, with its bases live'],
	] as const) {
		it(`should narrow its view by "Project" defined in its own text, in a note ${shown}, and leave the note exactly as it was`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await notes.createHolding(
				'Home',
				{ text: 'A base is written below.' },
				{ base: { quickFilters: [project], views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }] } },
				{ text: 'And the note goes on.' },
			);
			const home = await notes.note('Home').rememberedAsItIs();
			await notes.open('Home', mode);
			await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha', 'Beta');

			await places.writtenBase(1, { in: 'Home' }).switchOn('Project');
			await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha');
			await places.writtenBase(1, { in: 'Home' }).switchOff('Project');

			await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha', 'Beta');
			await home.shouldBeExactlyAsItWas();
		});

		// KTD6: a base written in a note is known by which of the note's bases it is.
		it(`should keep apart the switches of two bases written in one note ${shown}, also once the note is opened again`, async () => {
			const written = { quickFilters: [project], views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: offeringProject }] };
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await notes.createHolding('Home', { text: 'One base:' }, { base: written }, { text: 'And another, the same:' }, { base: written });
			await notes.open('Home', mode);
			await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha', 'Beta');
			await places.writtenBase(2, { in: 'Home' }).shouldShow('Alpha', 'Beta');

			await places.writtenBase(2, { in: 'Home' }).switchOn('Project');

			await places.writtenBase(2, { in: 'Home' }).shouldShow('Alpha');
			await places.writtenBase(1, { in: 'Home' }).shouldGoOnShowing('Alpha', 'Beta');
			await notes.close('Home');
			await notes.open('Home', mode);
			await places.writtenBase(2, { in: 'Home' }).shouldShow('Alpha');
			await places.writtenBase(2, { in: 'Home' }).shouldShowAsOn('Project');
			await places.writtenBase(1, { in: 'Home' }).shouldGoOnShowing('Alpha', 'Beta');
		});
	}
});

describe("A view of a type another plugin adds to Bases, and of each of Bases' own", () => {
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };

	// AE22. The other plugin draws the view its own way; Bases gives it its notes.
	it('should show only the project notes in a view of a type another plugin adds, with "Project" switched on', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('Rolled', {
			quickFilters: [project],
			views: [{ name: 'Everything', layout: 'of another plugin', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('Rolled', 'Everything').shouldShow('Alpha', 'Beta');

		await quickFilters.inView('Rolled', 'Everything').switchOn('Project');

		await bases.view('Rolled', 'Everything').shouldShow('Alpha');
	});

	// Bases' own layouts, beside it: a quick filter narrows each of them the same way.
	for (const [layout, laidOut] of [
		['table', 'a table'],
		['cards', 'cards'],
		['list', 'a list'],
	] as const) {
		it(`should show only the project notes in a view Bases lays out as ${laidOut}, with "Project" switched on`, async () => {
			await notes.createTagged('Alpha', 'project');
			await notes.create('Beta');
			await bases.create(`Laid out as ${layout}`, {
				quickFilters: [project],
				views: [{ name: 'Everything', layout, offers: [{ caption: 'Project', pinned: true }] }],
			});
			await bases.view(`Laid out as ${layout}`, 'Everything').shouldShow('Alpha', 'Beta');

			await quickFilters.inView(`Laid out as ${layout}`, 'Everything').switchOn('Project');

			await bases.view(`Laid out as ${layout}`, 'Everything').shouldShow('Alpha');
		});
	}
});

/** Text that takes many screens, in paragraphs of a line each. */
const manyScreensOfText = Array.from({ length: 300 }, (_, line) => `Line ${line + 1} of what the note says before the base.`).join('\n\n');

describe('A view with many pinned quick filters, in a pane beside another', () => {
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	const captions = ['Project', 'High priority', 'Due this week', 'Waiting on someone', 'Needs review'];
	const tagOf = (caption: string) => caption.toLowerCase().replaceAll(' ', '-');

	it("should keep every one of its toggles within reach, and leave Bases' own controls in sight", async () => {
		await notes.create('Alpha', { tags: captions.map(tagOf) });
		await notes.create('Beta', { tags: [tagOf('Project')] });
		await notes.create('Delta');
		await bases.create('Many beside', {
			quickFilters: captions.map((caption) => ({ caption, criteria: `file.hasTag("${tagOf(caption)}")` })),
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await notes.open('Delta', 'reading');
		await bases.openBeside('Many beside');
		await bases.view('Many beside', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
		await bases.view('Many beside', 'Everything').shouldHaveItsOwnControlsInSight();

		for (const caption of captions) {
			await quickFilters.inView('Many beside', 'Everything').switchOn(caption);
			await quickFilters.inView('Many beside', 'Everything').shouldShowAsOn(caption);
		}

		await bases.view('Many beside', 'Everything').shouldShow('Alpha');
		await bases.view('Many beside', 'Everything').shouldHaveItsOwnControlsInSight();
	});

	it('should go on showing how many quick filters are on, once the last of them is switched on where they have scrolled to it', async () => {
		await notes.create('Alpha', { tags: captions.map(tagOf) });
		await notes.create('Beta');
		await bases.create('Counted beside', {
			quickFilters: captions.map((caption) => ({ caption, criteria: `file.hasTag("${tagOf(caption)}")` })),
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await notes.open('Beta', 'reading');
		await bases.openBeside('Counted beside');
		await bases.view('Counted beside', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Counted beside', 'Everything').shouldHaveOutOfSight('Needs review');

		await quickFilters.inView('Counted beside', 'Everything').switchOn('Needs review');

		await bases.view('Counted beside', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Counted beside', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
		await quickFilters.inView('Counted beside', 'Everything').shouldHaveInSight('Needs review');
	});

	// A pointer on its way to one toggle while another is switched on, or is drawn as on once it applies, still reaches it.
	it('should keep its other toggles where they lie as one of them is switched on', async () => {
		await notes.create('Alpha', { tags: captions.map(tagOf) });
		await notes.create('Beta');
		await bases.create('Steady beside', {
			quickFilters: captions.map((caption) => ({ caption, criteria: `file.hasTag("${tagOf(caption)}")` })),
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await notes.open('Beta', 'reading');
		await bases.openBeside('Steady beside');
		await bases.view('Steady beside', 'Everything').shouldShow('Alpha', 'Beta');
		const next = await quickFilters.inView('Steady beside', 'Everything').toggleAsItLies('High priority');

		await quickFilters.inView('Steady beside', 'Everything').switchOn('Project');

		await bases.view('Steady beside', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Steady beside', 'Everything').shouldShowAsOn('Project');
		await quickFilters.inView('Steady beside', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
		await next.shouldStillLieWhereItLay();
	});
});
