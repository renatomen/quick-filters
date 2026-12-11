import { bases } from '../../dsl/bases';
import { devices } from '../../dsl/devices';
import { notes } from '../../dsl/notes';
import { places } from '../../dsl/places';
import { quickFilters } from '../../dsl/quick-filters';
import { vault } from '../../dsl/vault';

// The specifications in this folder run on a phone only: Obsidian's mobile interface at phone
// size, emulated on the desktop app. No real phone is involved.
describe('Quick filters on a phone', () => {
	before(async () => {
		await devices.shouldBeAPhone();
	});

	// A view lists every note in the vault that meets its filter, and a device remembers switches: each starts with neither.
	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
	});

	// A list of quick filters that a specification left open would lie over everything the next one does.
	afterEach(async () => {
		await quickFilters.dismissList();
	});

	// AE24
	it('should show only project notes once "Project" is switched on with a tap on its toggle, which is large enough for a finger', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await bases.create('In hand', {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ name: 'Everything', offers: [{ caption: 'Project', pinned: true }] }],
		});
		await bases.view('In hand', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('In hand', 'Everything').shouldBeLargeEnoughToTouch('Project');

		await quickFilters.inView('In hand', 'Everything').tap('Project');

		await bases.view('In hand', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('In hand', 'Everything').shouldShowAsOn('Project');
	});

	it('should switch on, from the searchable list, a quick filter the view offers without pinning it', async () => {
		await notes.create('Alpha', { tags: ['project'], priority: 'high' });
		await notes.createTagged('Beta', 'project');
		await notes.create('Gamma');
		await bases.create('Searched on a phone', {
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
		await bases.view('Searched on a phone', 'Everything').shouldShow('Alpha', 'Beta', 'Gamma');

		await quickFilters.inView('Searched on a phone', 'Everything').openList();
		await quickFilters.inView('Searched on a phone', 'Everything').searchListFor('hi');
		await quickFilters.inView('Searched on a phone', 'Everything').shouldFindInList('High');
		await quickFilters.inView('Searched on a phone', 'Everything').chooseFromList('High');
		await quickFilters.dismissList();

		await bases.view('Searched on a phone', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Searched on a phone', 'Everything').shouldShowAsOn('High');
		await quickFilters.inView('Searched on a phone', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
	});

	it("should keep every one of many pinned quick filters within reach of a finger, and leave Bases' own controls in sight", async () => {
		const captions = ['Project', 'High priority', 'Due this week', 'Waiting on someone', 'Needs review'];
		const tagOf = (caption: string) => caption.toLowerCase().replaceAll(' ', '-');
		await notes.create('Alpha', { tags: captions.map(tagOf) });
		await notes.create('Beta', { tags: [tagOf('Project')] });
		await notes.create('Delta');
		await bases.create('Many in hand', {
			quickFilters: captions.map((caption) => ({ caption, criteria: `file.hasTag("${tagOf(caption)}")` })),
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await bases.view('Many in hand', 'Everything').shouldShow('Alpha', 'Beta', 'Delta');
		await bases.view('Many in hand', 'Everything').shouldHaveItsOwnControlsInSight();

		for (const caption of captions) {
			await quickFilters.inView('Many in hand', 'Everything').tap(caption);
			await quickFilters.inView('Many in hand', 'Everything').shouldShowAsOn(caption);
		}

		await bases.view('Many in hand', 'Everything').shouldShow('Alpha');
		await bases.view('Many in hand', 'Everything').shouldHaveItsOwnControlsInSight();
	});

	it('should go on showing how many quick filters are on, once the last of many pinned ones is switched on where they have scrolled to it', async () => {
		const captions = ['Project', 'High priority', 'Due this week', 'Waiting on someone', 'Needs review'];
		const tagOf = (caption: string) => caption.toLowerCase().replaceAll(' ', '-');
		await notes.create('Alpha', { tags: captions.map(tagOf) });
		await notes.create('Beta');
		await bases.create('Counted in hand', {
			quickFilters: captions.map((caption) => ({ caption, criteria: `file.hasTag("${tagOf(caption)}")` })),
			views: [{ name: 'Everything', offers: captions.map((caption) => ({ caption, pinned: true })) }],
		});
		await bases.view('Counted in hand', 'Everything').shouldShow('Alpha', 'Beta');
		await quickFilters.inView('Counted in hand', 'Everything').shouldHaveOutOfSight('Needs review');

		await quickFilters.inView('Counted in hand', 'Everything').tap('Needs review');

		await bases.view('Counted in hand', 'Everything').shouldShow('Alpha');
		await quickFilters.inView('Counted in hand', 'Everything').shouldShowOnTheListControlThatThisManyAreOn(1);
		await quickFilters.inView('Counted in hand', 'Everything').shouldHaveInSight('Needs review');
	});

	// AE23 and AE24: a note is shown for reading when it is opened on a phone.
	it('should narrow a base written in a note by "Project" defined in its own text, and leave the note exactly as it was', async () => {
		await notes.createTagged('Alpha', 'project');
		await notes.create('Beta');
		await notes.createHolding(
			'Home',
			{ text: 'A base is written below.' },
			{
				base: {
					quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
					views: [{ name: 'Everything', filter: 'file.basename != "Home"', offers: [{ caption: 'Project', pinned: true }] }],
				},
			},
		);
		const home = await notes.note('Home').rememberedAsItIs();
		await notes.open('Home', 'reading');
		await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha', 'Beta');

		await places.writtenBase(1, { in: 'Home' }).switchOn('Project');
		await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha');
		await places.writtenBase(1, { in: 'Home' }).switchOff('Project');

		await places.writtenBase(1, { in: 'Home' }).shouldShow('Alpha', 'Beta');
		await home.shouldBeExactlyAsItWas();
	});
});
