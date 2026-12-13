import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('Creating a quick filter from scratch', () => {
	const tasks = bases.view('Tasks', 'Open');
	const filters = quickFilters.inView('Tasks', 'Open');
	const { draft, preview } = quickFilters;

	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
		await notes.create('Alpha', { priority: 'high', status: 'open' });
		await notes.create('Beta', { priority: 'low', status: 'open' });
		await notes.create('Gamma', { priority: 'low', status: 'done' });
		await bases.create('Tasks', {
			views: [{ name: 'Open', filter: 'status != "done"' }, { name: 'All' }],
		});
		await tasks.shouldShow('Alpha', 'Beta');
	});

	afterEach(async () => {
		await preview.cancelIfOpen();
	});

	async function draftLow(): Promise<void> {
		await filters.startNewQuickFilterByKeyboard();
		await draft.name('Low');
		await draft.requirePriority('low');
	}

	// AE9
	it('should preview only open low priority tasks while creating Low', async () => {
		await draftLow();
		await preview.shouldMatch('Beta');
	});

	// AE10
	it('should show only open low priority tasks when Low is switched on after reopening', async () => {
		await draftLow();
		await draft.create();
		await bases.close('Tasks');
		await bases.open('Tasks');
		await tasks.shouldShow('Alpha', 'Beta');

		await filters.switchOn('Low');
		await tasks.shouldShow('Beta');
	});

	// AE11
	it('should leave Low off so that creating it keeps all open tasks visible', async () => {
		await draftLow();
		await draft.create();
		await filters.shouldShowAsOff('Low');
		await tasks.shouldGoOnShowing('Alpha', 'Beta');
	});

	// AE12
	it('should pin Low in the current view and offer it nowhere else', async () => {
		await draftLow();
		await draft.create();
		await tasks.shouldOffer({ caption: 'Low', pinned: true });
		await bases.view('Tasks', 'All').shouldOffer();
	});

	// AE13
	it('should preserve the view condition that excludes completed tasks', async () => {
		await draftLow();
		await draft.create();
		await tasks.shouldHaveAsItsOwnFilter({ and: ['status != "done"'] });
	});

	// AE14
	it('should leave the base file untouched when a new filter is cancelled', async () => {
		const original = await bases.base('Tasks').rememberedAsItIs();
		await draftLow();
		await preview.shouldMatch('Beta');
		await preview.cancel();
		await original.shouldBeExactlyAsItWas();
	});

	// AE15
	it('should refuse to create just the finished part of a draft', async () => {
		const original = await bases.base('Tasks').rememberedAsItIs();
		await draftLow();
		await preview.shouldMatch('Beta');
		await draft.startAnotherCondition();
		await draft.shouldRefuseCreation(/condition/i);
		await original.shouldBeExactlyAsItWas();
	});

	// AE16
	it('should keep my conditions when the name is taken and let me choose another name', async () => {
		await draftLow();
		await draft.create();
		await tasks.shouldShow('Alpha', 'Beta');
		await draftLow();
		await draft.shouldRefuseCreation(/name is already in use/i);
		await draft.name('Later');
		await draft.create();
		await filters.switchOn('Later');
		await tasks.shouldShow('Beta');
	});
});
