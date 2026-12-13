import { describe, expect, it } from 'vitest';
import { viewNames, withQuickFilterCreated, withQuickFilterRevised } from '../../src/definitions/changes';

const low = { caption: 'Low', criteria: 'priority == "low"' };
const draft = { ...low, view: 'Open', caption: ' Low ' };
const all = ['Open', 'All', 'Inbox'];
const open = { name: 'Open', filters: 'status != "done"' };
const other = { name: 'All', order: ['priority'] };
const inbox = { name: 'Inbox' };
const base = { views: [open, other, inbox] };
const pin = { caption: 'Low', pinned: true };
const choice = { caption: 'Low', pinned: false };

describe('Choosing availability when creating a quick filter', () => {
	it('should list view names in base order, including names containing markup', () => {
		expect(viewNames({ views: [open, { name: '<all>' }, inbox] })).toEqual(['Open', '<all>', 'Inbox']);
	});

	it('should pin here and offer the filter unpinned elsewhere for all views', () => {
		expect(withQuickFilterCreated(base, draft, { all, selected: all })).toEqual({
			base: { quickFilters: [low], views: [
				{ ...open, quickFilters: [pin] }, { ...other, quickFilters: [choice] }, { ...inbox, quickFilters: [choice] },
			] },
		});
	});

	it('should leave the current view untouched when only a different view is selected', () => {
		expect(withQuickFilterCreated(base, draft, { all, selected: ['Inbox'] })).toEqual({
			base: { quickFilters: [low], views: [open, other, { ...inbox, quickFilters: [choice] }] },
		});
	});

	it('should keep the definition in the base alone with no views selected', () => {
		expect(withQuickFilterCreated(base, draft, { all, selected: [] })).toEqual({ base: { ...base, quickFilters: [low] } });
	});

	it.each([[open, other, other], [open, other, {}], [open, other, { name: ' ' }], [open, other, null]])(
		'should refuse an ambiguous or malformed list %#', (...views) => {
			expect(viewNames({ views })).toEqual([]);
			expect(withQuickFilterCreated({ views }, draft, { all, selected: ['Open'] })).toEqual({ refused: 'views-changed' });
		},
	);

	it.each([['Missing'], ['Open', 'Open']])('should refuse a selection outside the known views or repeated %#', (...selected) => {
		expect(withQuickFilterCreated(base, draft, { all, selected })).toEqual({ refused: 'views-changed' });
	});
});

describe('Choosing availability when editing a quick filter', () => {
	const high = { caption: 'High', pinned: true, extra: 42 };
	const retained = { ...pin, color: 'blue' };
	const current = {
		quickFilters: [{ ...low, custom: true }, { caption: 'High', criteria: 'priority == "high"' }],
		views: [{ ...open, quickFilters: [choice, high] }, other, { ...inbox, quickFilters: [retained] }],
	};
	const revision = { original: low, criteria: { and: [low.criteria] }, views: ['Open', 'Inbox'] };

	it('should change assignments alone and keep native settings, retained pins and unrelated choices', () => {
		const before = structuredClone(current);
		expect(withQuickFilterRevised(current, revision, { all, selected: ['All', 'Inbox'] })).toEqual({
			base: { ...current, views: [
				{ ...open, quickFilters: [high] }, { ...other, quickFilters: [choice] }, { ...inbox, quickFilters: [retained] },
			] },
		});
		expect(current).toEqual(before);
	});

	it('should combine changed criteria with removing all offers', () => {
		const criteria = 'priority < 2';
		expect(withQuickFilterRevised(current, { ...revision, criteria }, { all, selected: [] })).toEqual({
			base: {
				quickFilters: [{ ...low, criteria, custom: true }, current.quickFilters[1]],
				views: [{ ...open, quickFilters: [high] }, other, { ...inbox, quickFilters: [] }],
			},
		});
	});

	it('should skip a write for the same set of views in a different selection order', () => {
		expect(withQuickFilterRevised(current, revision, { all, selected: ['Inbox', 'Open'] })).toEqual({ refused: 'unchanged' });
	});

	it('should refuse new views even when the original audience is unchanged', () => {
		const changed = { ...current, views: [...current.views, { name: 'Later' }] };
		expect(withQuickFilterRevised(changed, revision, { all, selected: all })).toEqual({ refused: 'views-changed' });
	});

	it.each([{ quickFilters: pin }, { quickFilters: [null] }, { quickFilters: [{ caption: 'High', pinned: 'no' }] }])(
		'should preserve malformed choices in a newly selected view %j', (invalid) => {
			const changed = { ...current, views: [current.views[0], { ...other, ...invalid }, current.views[2]] };
			expect(withQuickFilterRevised(changed, revision, { all, selected: all })).toEqual({ refused: 'not-a-list' });
		},
	);
});
