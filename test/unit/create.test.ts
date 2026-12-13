import { describe, expect, it } from 'vitest';
import { withQuickFilterCreated } from '../../src/definitions/changes';

const draft = { view: 'Open', caption: ' Low ', criteria: 'priority == "low"' };
const low = { caption: 'Low', criteria: draft.criteria };
const pin = { caption: 'Low', pinned: true };

describe('Creating a quick filter from a draft', () => {
	it('should create a first definition and pin it in a view with no native filter', () => {
		const result = withQuickFilterCreated({ views: [{ name: 'Open' }] }, draft);
		expect(result).toEqual({ base: { quickFilters: [low], views: [{ name: 'Open', quickFilters: [pin] }] } });
	});

	it('should preserve native conditions, other views, existing definitions and custom data', () => {
		const high = { caption: 'High', criteria: 'priority == "high"', custom: 42 };
		const open = { name: 'Open', filters: 'status != "done"', quickFilters: [{ caption: 'High', pinned: false }] };
		const other = { name: 'All', quickFilters: [{ caption: 'High', pinned: true }] };
		const base = { quickFilters: [high], filters: 'file.inFolder("Tasks")', views: [other, open], extra: true };
		const before = structuredClone(base);
		const result = withQuickFilterCreated(base, { ...draft, criteria: { and: [draft.criteria] } });
		expect(result).toEqual({
			base: { ...base, quickFilters: [high, low], views: [other, { ...open, quickFilters: [...open.quickFilters, pin] }] },
		});
		expect(base).toEqual(before);
	});

	it('should reject an empty name or a draft without conditions', () => {
		const base = { views: [{ name: 'Open' }] };
		expect(withQuickFilterCreated(base, { ...draft, caption: ' ' })).toEqual({ refused: 'no-caption' });
		expect(withQuickFilterCreated(base, { ...draft, criteria: { and: [] } })).toEqual({ refused: 'no-filter' });
	});

	it('should reject a name taken since the draft opened, regardless of case', () => {
		const base = { views: [{ name: 'Open' }], quickFilters: [{ caption: 'LOW', criteria: 'false' }] };
		expect(withQuickFilterCreated(base, draft)).toEqual({ refused: 'caption-taken' });
	});

	it('should never give a dangling reference in a different view a new meaning', () => {
		const base = { views: [{ name: 'Open' }, { name: 'All', quickFilters: [pin] }] };
		expect(withQuickFilterCreated(base, draft)).toEqual({ refused: 'caption-taken' });
	});

	it.each([
		{ views: [{ name: 'All' }] },
		{ views: [{ name: 'Open' }, { name: 'Open' }] },
	])('should refuse when the destination has no unique match in %j', (base) => {
		expect(withQuickFilterCreated(base, draft)).toEqual({ refused: 'view-gone' });
	});

	it.each([
		{ views: [{ name: 'Open' }], quickFilters: low },
		{ views: [{ name: 'Open', quickFilters: pin }] },
	])('should preserve malformed lists in %j', (base) => {
		expect(withQuickFilterCreated(base, draft)).toEqual({ refused: 'not-a-list' });
	});
});
