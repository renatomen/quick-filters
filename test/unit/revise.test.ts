import { describe, expect, it } from 'vitest';
import { viewsOffering, withQuickFilterRevised } from '../../src/definitions/changes';

const original = { caption: 'High', criteria: 'priority == "high"' };
const criteria = 'priority == "low"';
const choice = { caption: 'High', pinned: false };
const open = { name: 'Open', filters: 'status != "done"', quickFilters: [{ ...choice, pinned: true }] };
const all = { name: 'All', quickFilters: [choice] };
const base = { quickFilters: [original], views: [open, all] };
const request = { original, views: ['Open', 'All'], criteria };

describe('Saving changes to a shared quick filter', () => {
	it('should allow editing a base-only definition without assigning it', () => {
		const alone = { quickFilters: [original], views: [{ name: 'Open' }] };
		expect(withQuickFilterRevised(alone, { ...request, views: [] }, { all: ['Open'], selected: [] })).toEqual({
			base: { ...alone, quickFilters: [{ ...original, criteria }] },
		});
	});

	it('should refuse to remove an assignment made after opening a base-only definition', () => {
		expect(withQuickFilterRevised(base, { ...request, views: [] }, { all: ['Open', 'All'], selected: [] }))
			.toEqual({ refused: 'views-changed' });
	});

	it('should name the views that offer the filter by its exact caption, whether pinned or not', () => {
		const other = { name: 'Other', quickFilters: [{ caption: 'HIGH' }] };
		expect(viewsOffering({ ...base, views: [open, other, all] }, 'High')).toEqual(['Open', 'All']);
	});

	it('should replace only the criteria and preserve unrelated edits, pins and native filters', () => {
		const first = { caption: 'Other', criteria: 'true' };
		const shared = { ...original, custom: 42 };
		const current = { ...base, extra: true, quickFilters: [first, shared] };
		const before = structuredClone(current);
		expect(withQuickFilterRevised(current, { ...request, criteria: { and: [criteria] } })).toEqual({
			base: { ...current, quickFilters: [first, { ...shared, criteria }] },
		});
		expect(current).toEqual(before);
	});

	it('should leave the original representation intact when the editor wraps a single condition', () => {
		expect(withQuickFilterRevised(base, { ...request, criteria: { and: [original.criteria] } })).toEqual({ refused: 'unchanged' });
	});

	it('should avoid writing an unchanged group', () => {
		const grouped = { ...original, criteria: { or: [original.criteria, criteria] } };
		const current = { ...base, quickFilters: [grouped] };
		const unchanged = { ...request, original: grouped, criteria: structuredClone(grouped.criteria) };
		expect(withQuickFilterRevised(current, unchanged)).toEqual({ refused: 'unchanged' });
	});

	it.each([
		[],
		[{ ...original, criteria: 'false' }],
		[{ ...original, caption: 'HIGH' }],
		[original, { ...original, caption: 'HIGH' }],
	])('should reject a missing, changed or ambiguous definition %#', (...quickFilters) => {
		expect(withQuickFilterRevised({ ...base, quickFilters }, request)).toEqual({ refused: 'filter-changed' });
	});

	it.each([
		[open],
		[open, { ...all, name: 'Renamed' }],
		[open, all, { ...all, name: 'Third' }],
		[open, all, { quickFilters: [choice] }],
		[open, all, { name: 'Open' }],
		[open, { ...all, quickFilters: [choice, choice] }],
	])('should reject a different or ambiguous audience %#', (...views) => {
		expect(withQuickFilterRevised({ ...base, views }, request)).toEqual({ refused: 'views-changed' });
	});
});
