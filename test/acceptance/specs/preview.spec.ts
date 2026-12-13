import { bases } from '../dsl/bases';
import { devices } from '../dsl/devices';
import { notes } from '../dsl/notes';
import { places } from '../dsl/places';
import { quickFilters } from '../dsl/quick-filters';
import { vault } from '../dsl/vault';

describe('Trying a quick filter without changing the view', () => {
	const tasks = bases.view('Tasks', 'Open');
	const filters = quickFilters.inView('Tasks', 'Open');
	const { draft, preview } = quickFilters;
	const exceptEcho = { caption: 'Except Echo', criteria: 'file.basename != "Echo"' };

	beforeEach(async () => {
		await vault.empty();
		await devices.rememberNoSwitches();
		await notes.create('Alpha', { status: 'open', priority: 'high' });
		await notes.create('Beta', { status: 'open', priority: 'low' });
		await notes.create('Gamma', { status: 'done', priority: 'low' });
		await notes.create('Delta', { status: 'open', priority: 'high' });
		await bases.create('Tasks', {
			quickFilters: [
				{ caption: 'High', criteria: 'priority == "high"' },
				{ ...exceptEcho },
			],
			views: [
				{
					name: 'Open',
					filter: 'status != "done"',
					offers: [{ caption: 'High', pinned: true }, { caption: 'Except Echo', pinned: true }],
				},
				{ name: 'All', offers: [{ caption: 'High', pinned: false }] },
			],
		});
		await tasks.shouldShow('Alpha', 'Beta', 'Delta');
		await tasks.sortByNoteName();
		await filters.switchOn('High');
		await tasks.shouldShow('Alpha', 'Delta');
		await filters.shouldShowAsOn('High');
	});

	afterEach(async () => {
		await preview.cancelIfOpen();
	});

	// AE28
	it('should offer Edit and Unpin directly from the High pill', async () => {
		await filters.openPillActions('High', 'right-click');
		await quickFilters.actions.shouldOffer('Edit', 'Unpin');
		await quickFilters.actions.dismiss();
	});

	// AE29
	it('should unpin High from its keyboard menu and keep it available', async () => {
		await filters.openPillActions('High', 'keyboard');
		await quickFilters.actions.shouldOffer('Unpin');
		await quickFilters.actions.takeWithKeyboard('Unpin');
		await tasks.shouldOffer({ caption: 'High', pinned: false }, { caption: 'Except Echo', pinned: true });
	});

	async function tryPriority(priority: string): Promise<void> {
		await filters.previewByKeyboard('High');
		await preview.shouldMatch('Alpha', 'Delta');
		await preview.changePriorityTo(priority);
	}

	// AE1
	it('should preview low priority in place of High and still exclude completed tasks', async () => {
		await tryPriority('low');
		await preview.shouldMatch('Beta');
	});

	// AE2
	it('should keep showing the high priority tasks while trying low and after cancelling', async () => {
		const tab = places.tab('Tasks');
		await tab.watchForSignals();
		await tryPriority('low');
		await preview.shouldMatch('Beta');
		await tasks.shouldGoOnShowing('Alpha', 'Delta');
		await preview.cancel();
		await tasks.shouldGoOnShowing('Alpha', 'Delta');
		await tab.shouldNeverHaveDrawnAnythingElse('Open', 'Alpha', 'Delta');
		await filters.shouldShowAsOn('High');
	});

	// AE3
	it('should leave the base file unchanged while trying low and after cancelling', async () => {
		const original = await bases.base('Tasks').rememberedAsItIs();
		await tryPriority('low');
		await preview.shouldMatch('Beta');
		await original.shouldBeExactlyAsItWas();
		await preview.cancel();
		await original.shouldBeExactlyAsItWas();
	});

	// AE4
	it('should start again from High when reopening a cancelled preview', async () => {
		await tryPriority('low');
		await preview.shouldMatch('Beta');
		await preview.cancel();
		await filters.preview('High');
		await preview.shouldMatch('Alpha', 'Delta');
	});

	// AE5
	it('should keep the other active quick filters in the preview', async () => {
		await filters.switchOff('High');
		await notes.create('Echo', { status: 'open', priority: 'low' });
		await tasks.shouldShow('Alpha', 'Beta', 'Delta', 'Echo');
		await filters.switchOn('Except Echo');
		await tasks.shouldShow('Alpha', 'Beta', 'Delta');
		await filters.switchOn('High');
		await tasks.shouldShow('Alpha', 'Delta');
		await tryPriority('low');
		await preview.shouldMatch('Beta');
	});

	// AE7
	it('should close an open draft when quick filters is turned off', async () => {
		await tryPriority('low');
		await preview.shouldMatch('Beta');
		try {
			await quickFilters.switchOff();
			await preview.shouldBeClosed();
		} finally {
			await quickFilters.switchBackOn();
		}
	});

	// AE6
	it('should report zero matches for a priority no task has', async () => {
		await tryPriority('medium');
		await preview.shouldMatch();
	});

	// AE17
	it('should leave the base untouched when Edit opens', async () => {
		const original = await bases.base('Tasks').rememberedAsItIs();
		await filters.edit('High');
		await original.shouldBeExactlyAsItWas();
		await preview.shouldMatch('Alpha', 'Delta');
	});

	// AE18
	it('should apply the new criteria immediately when saving a switched-on quick filter', async () => {
		await tryPriority('low');
		await draft.saveChanges();
		await tasks.shouldGoOnShowing('Beta');
		await filters.shouldShowAsOn('High');
	});

	// AE19
	it('should retain the changed definition when reopening the base', async () => {
		await tryPriority('low');
		await draft.saveChanges();
		await bases.close('Tasks');
		await bases.open('Tasks');
		await bases.base('Tasks').shouldDefineQuickFilters({ caption: 'High', criteria: 'priority == "low"' }, exceptEcho);
	});

	// AE20
	it('should show every affected view before saving a shared filter, even where it is unpinned', async () => {
		await filters.edit('High');
		await draft.shouldAffect('Open', 'All');
	});

	// AE22
	it('should include High again in the preview when changing from a replacement to a new filter', async () => {
		await tryPriority('low');
		await preview.shouldMatch('Beta');
		await draft.startCopy();
		await preview.shouldMatch();
	});

	// AE21
	it('should keep the original definition when saving changed criteria as a new quick filter', async () => {
		await tryPriority('low');
		await draft.saveAsNew('Low');
		await bases.base('Tasks').shouldDefineQuickFilters(
			{ caption: 'High', criteria: 'priority == "high"' },
			exceptEcho,
			{ caption: 'Low', criteria: 'priority == "low"' },
		);
	});
});
