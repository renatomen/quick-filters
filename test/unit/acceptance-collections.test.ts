import { beforeEach, describe, expect, it, vi } from 'vitest';
import { bases } from '../acceptance/dsl/bases';
import { quickFilters } from '../acceptance/dsl/quick-filters';
import type { ObsidianDriver } from '../acceptance/drivers/obsidian-driver';

const driver = vi.hoisted(() => ({
	notesShownIn: vi.fn<ObsidianDriver['notesShownIn']>(),
	quickFilterShownAsDisabled: vi.fn<ObsidianDriver['quickFilterShownAsDisabled']>(),
}));
vi.mock('../acceptance/drivers', () => ({ obsidian: driver }));
vi.mock('../acceptance/dsl/eventually', () => ({
	eventually: (check: () => Promise<void>) => check(),
}));

describe('collections displayed in a view', () => {
	beforeEach(() => {
		vi.resetAllMocks();
	});

	it('should ignore order and retain case, accents and duplicate names', async () => {
		const shown = ['Été', 'a', 'A', 'a'];
		driver.notesShownIn.mockResolvedValue(shown);
		const view = bases.view('Projects', 'Everything');
		await view.shouldShow('a', 'Été', 'a', 'A');
		await expect(view.shouldShow('Été', 'A', 'a')).rejects.toThrow('expected notes');
		await expect(view.shouldShow('Ete', 'A', 'a', 'a')).rejects.toThrow('expected notes');
		expect(shown).toEqual(['Été', 'a', 'A', 'a']);
	});

	it('should check disabled captions in order and stop at the first mismatch', async () => {
		const observe = driver.quickFilterShownAsDisabled.mockResolvedValueOnce(true).mockResolvedValueOnce(false);
		const view = quickFilters.inView('Projects', 'Everything');
		await expect(view.shouldShowAsDisabled('First', 'Next', 'Last')).rejects.toThrow('"Next" as disabled');
		expect(observe.mock.calls.map(call => call[2])).toEqual(['First', 'Next']);
	});
});
