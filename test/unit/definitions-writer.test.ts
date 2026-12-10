import { describe, expect, it } from 'vitest';
import { savableOf, withFilterSaved } from '../../src/definitions/writer';

const tagged = 'file.hasTag("project")';
const high = 'priority == "high"';

describe('what of the filter of a view can be saved as a quick filter', () => {
	it('should be the whole filter, and each condition of a filter that requires all of several', () => {
		expect(savableOf({ and: [tagged, high] })).toEqual([
			{ condition: null, criteria: { and: [tagged, high] } },
			{ condition: 0, criteria: tagged },
			{ condition: 1, criteria: high },
		]);
		expect(savableOf({ and: [tagged, { or: [high, 'status == "open"'] }] })).toEqual([
			{ condition: null, criteria: { and: [tagged, { or: [high, 'status == "open"'] }] } },
			{ condition: 0, criteria: tagged },
			{ condition: 1, criteria: { or: [high, 'status == "open"'] } },
		]);
	});

	it('should be the whole filter only when it does not require all of several conditions', () => {
		expect(savableOf(tagged)).toEqual([{ condition: null, criteria: tagged }]);
		expect(savableOf({ and: [tagged] })).toEqual([{ condition: null, criteria: tagged }]);
		expect(savableOf({ or: [tagged, high] })).toEqual([{ condition: null, criteria: { or: [tagged, high] } }]);
		expect(savableOf({ not: [tagged, high] })).toEqual([{ condition: null, criteria: { not: [tagged, high] } }]);
		// A group that says more than that all are required is not taken apart.
		expect(savableOf({ and: [tagged, high], or: [tagged] })).toEqual([{ condition: null, criteria: { and: [tagged, high], or: [tagged] } }]);
	});

	it('should leave out a condition that asks nothing, and the choice with it when one condition is left', () => {
		expect(savableOf({ and: [tagged, '', high] })).toEqual([
			{ condition: null, criteria: { and: [tagged, '', high] } },
			{ condition: 0, criteria: tagged },
			{ condition: 2, criteria: high },
		]);
		expect(savableOf({ and: [tagged, '  '] })).toEqual([{ condition: null, criteria: { and: [tagged, '  '] } }]);
	});

	it('should be nothing for a view with no filter that asks anything', () => {
		expect(savableOf(undefined)).toEqual([]);
		expect(savableOf(null)).toEqual([]);
		expect(savableOf('  ')).toEqual([]);
		expect(savableOf({ and: [] })).toEqual([]);
		expect(savableOf(['not a filter'])).toEqual([]);
	});
});

describe('saving one of the conditions a view requires as a quick filter', () => {
	const base = {
		views: [{ type: 'table', name: 'Everything', filters: { and: [tagged, high, 'status == "open"'] }, limit: 5 }],
	};

	it('should define the quick filter with that condition, and leave the other conditions on the view, where its filter was', () => {
		const saved = withFilterSaved(base, { view: 'Everything', caption: 'High', filter: { and: [tagged, high, 'status == "open"'] }, condition: 1 });

		expect(saved).toEqual({
			caption: 'High',
			base: {
				quickFilters: [{ caption: 'High', criteria: high }],
				views: [{ type: 'table', name: 'Everything', filters: { and: [tagged, 'status == "open"'] }, limit: 5, quickFilters: [{ caption: 'High', pinned: true }] }],
			},
		});
		expect(Object.keys((saved as { base: { views: object[] } }).base.views[0] ?? {})).toEqual(['type', 'name', 'filters', 'limit', 'quickFilters']);
	});

	it('should leave a filter that requires all of the one condition left, as Bases writes a filter of one condition', () => {
		const two = { views: [{ type: 'table', name: 'Everything', filters: { and: [tagged, high] } }] };

		const saved = withFilterSaved(two, { view: 'Everything', caption: 'Project', filter: { and: [tagged, high] }, condition: 0 });

		expect(saved).toMatchObject({ base: { quickFilters: [{ caption: 'Project', criteria: tagged }], views: [{ filters: { and: [high] } }] } });
	});

	it('should refuse when the filter of the view is no longer the one the condition was chosen from', () => {
		const request = { view: 'Everything', caption: 'High', condition: 1 };

		expect(withFilterSaved(base, { ...request, filter: { and: [tagged, high] } })).toEqual({ refused: 'filter-changed' });
		expect(withFilterSaved(base, { ...request, filter: { and: [high, tagged, 'status == "open"'] } })).toEqual({ refused: 'filter-changed' });
	});

	it('should refuse a condition the filter does not have, or that asks nothing', () => {
		const filter = { and: [tagged, high, 'status == "open"'] };
		const blank = { views: [{ type: 'table', name: 'Everything', filters: { and: [tagged, ''] } }] };

		expect(withFilterSaved(base, { view: 'Everything', caption: 'High', filter, condition: 3 })).toEqual({ refused: 'filter-changed' });
		expect(withFilterSaved(base, { view: 'Everything', caption: 'High', filter, condition: -1 })).toEqual({ refused: 'filter-changed' });
		expect(withFilterSaved(blank, { view: 'Everything', caption: 'High', filter: { and: [tagged, ''] }, condition: 1 })).toEqual({ refused: 'filter-changed' });
		// A filter that does not require all of several conditions has no condition to save on its own.
		expect(
			withFilterSaved({ views: [{ type: 'table', name: 'Everything', filters: { or: [tagged, high] } }] }, { view: 'Everything', caption: 'High', filter: { or: [tagged, high] }, condition: 0 }),
		).toEqual({ refused: 'filter-changed' });
	});

	it('should leave what it was given as it was', () => {
		const before = structuredClone(base);

		withFilterSaved(base, { view: 'Everything', caption: 'High', filter: { and: [tagged, high, 'status == "open"'] }, condition: 1 });

		expect(base).toEqual(before);
	});
});

describe('saving the filter of a view as a quick filter', () => {
	it('should define the quick filter with what the filter held, have the view offer it pinned, and take the filter out of the view', () => {
		const base = { views: [{ type: 'table', name: 'Everything', filters: { and: [tagged] } }] };

		const saved = withFilterSaved(base, { view: 'Everything', caption: 'Project', filter: { and: [tagged] } });

		expect(saved).toEqual({
			caption: 'Project',
			base: {
				quickFilters: [{ caption: 'Project', criteria: tagged }],
				views: [{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'Project', pinned: true }] }],
			},
		});
	});

	it('should take a filter that requires all of one condition as that condition, and any other filter as it is', () => {
		const criteriaSavedFrom = (filter: unknown): unknown => {
			const saved = withFilterSaved({ views: [{ type: 'table', name: 'Everything', filters: filter }] }, { view: 'Everything', caption: 'Saved', filter });
			return 'base' in saved ? (saved.base as { quickFilters: { criteria: unknown }[] }).quickFilters[0]?.criteria : saved;
		};

		expect(criteriaSavedFrom({ and: [tagged] })).toEqual(tagged);
		expect(criteriaSavedFrom(tagged)).toEqual(tagged);
		expect(criteriaSavedFrom({ and: [{ or: [tagged, high] }] })).toEqual({ or: [tagged, high] });
		expect(criteriaSavedFrom({ and: [tagged, high] })).toEqual({ and: [tagged, high] });
		expect(criteriaSavedFrom({ or: [tagged, high] })).toEqual({ or: [tagged, high] });
		expect(criteriaSavedFrom({ or: [tagged] })).toEqual({ or: [tagged] });
		expect(criteriaSavedFrom({ not: [tagged] })).toEqual({ not: [tagged] });
	});

	it('should add the quick filter after the ones the base defines and the ones the view offers', () => {
		const base = {
			quickFilters: [{ caption: 'High', criteria: high }],
			views: [{ type: 'table', name: 'Everything', filters: tagged, quickFilters: [{ caption: 'High', pinned: false }] }],
		};

		const saved = withFilterSaved(base, { view: 'Everything', caption: 'Project', filter: tagged });

		expect(saved).toEqual({
			caption: 'Project',
			base: {
				quickFilters: [
					{ caption: 'High', criteria: high },
					{ caption: 'Project', criteria: tagged },
				],
				views: [
					{
						type: 'table',
						name: 'Everything',
						quickFilters: [
							{ caption: 'High', pinned: false },
							{ caption: 'Project', pinned: true },
						],
					},
				],
			},
		});
	});

	it('should pin the quick filter where the view names it already, whatever its capitals there', () => {
		const base = {
			views: [
				{
					type: 'table',
					name: 'Everything',
					filters: tagged,
					quickFilters: [
						{ caption: 'project', pinned: false },
						{ caption: 'Gone', pinned: true },
					],
				},
			],
		};

		const saved = withFilterSaved(base, { view: 'Everything', caption: 'Project', filter: tagged });

		expect(saved).toMatchObject({
			base: {
				views: [
					{
						quickFilters: [
							{ caption: 'Project', pinned: true },
							{ caption: 'Gone', pinned: true },
						],
					},
				],
			},
		});
	});

	it('should put the first quick filter of a base in front of what the base holds, and a later one where the others are', () => {
		const first = withFilterSaved(
			{ filters: 'file.ext == "md"', views: [{ type: 'table', name: 'Everything', filters: tagged, limit: 5 }] },
			{ view: 'Everything', caption: 'Project', filter: tagged },
		);
		const later = withFilterSaved(
			{
				filters: 'file.ext == "md"',
				quickFilters: [{ caption: 'High', criteria: high }],
				views: [{ quickFilters: [], type: 'table', name: 'Everything', filters: tagged, limit: 5 }],
			},
			{ view: 'Everything', caption: 'Project', filter: tagged },
		);
		const keysOf = (saved: unknown): unknown => {
			const { base } = saved as { base: { views: object[] } };
			return [Object.keys(base), Object.keys(base.views[0] ?? {})];
		};

		expect(keysOf(first)).toEqual([
			['quickFilters', 'filters', 'views'],
			['type', 'name', 'limit', 'quickFilters'],
		]);
		expect(keysOf(later)).toEqual([
			['filters', 'quickFilters', 'views'],
			['quickFilters', 'type', 'name', 'limit'],
		]);
	});

	it('should take a place for quick filters that has nothing in it as an empty list', () => {
		const base = { quickFilters: null, views: [{ type: 'table', name: 'Everything', filters: tagged, quickFilters: null }] };

		const saved = withFilterSaved(base, { view: 'Everything', caption: 'Project', filter: tagged });

		expect(saved).toMatchObject({
			base: {
				quickFilters: [{ caption: 'Project', criteria: tagged }],
				views: [{ quickFilters: [{ caption: 'Project', pinned: true }] }],
			},
		});
	});

	it('should save the caption without the blanks around it', () => {
		const base = { views: [{ type: 'table', name: 'Everything', filters: tagged }] };

		const saved = withFilterSaved(base, { view: 'Everything', caption: '  Project ', filter: tagged });

		expect(saved).toMatchObject({ caption: 'Project', base: { quickFilters: [{ caption: 'Project' }] } });
	});

	it('should leave what it was given as it was', () => {
		const base = {
			quickFilters: [{ caption: 'High', criteria: high }],
			views: [{ type: 'table', name: 'Everything', filters: { and: [tagged] }, quickFilters: [{ caption: 'High', pinned: true }] }],
		};
		const before = structuredClone(base);

		withFilterSaved(base, { view: 'Everything', caption: 'Project', filter: { and: [tagged] } });

		expect(base).toEqual(before);
	});

	describe('when it cannot be done to the base as it is', () => {
		const base = {
			quickFilters: [{ caption: 'High', criteria: high }],
			views: [
				{ type: 'table', name: 'Everything', filters: { and: [tagged] } },
				{ type: 'table', name: 'Plain' },
				{ type: 'table', name: 'Asks nothing', filters: { and: [] } },
			],
		};
		const request = { view: 'Everything', caption: 'Project', filter: { and: [tagged] } };

		it('should refuse a caption with nothing in it', () => {
			expect(withFilterSaved(base, { ...request, caption: '' })).toEqual({ refused: 'no-caption' });
			expect(withFilterSaved(base, { ...request, caption: '   ' })).toEqual({ refused: 'no-caption' });
		});

		it('should refuse when the base no longer has the view', () => {
			expect(withFilterSaved(base, { ...request, view: 'Renamed' })).toEqual({ refused: 'view-gone' });
			expect(withFilterSaved({ views: 'not a list' }, request)).toEqual({ refused: 'view-gone' });
			expect(withFilterSaved({}, request)).toEqual({ refused: 'view-gone' });
			// An empty file parses to nothing at all.
			expect(withFilterSaved(null, request)).toEqual({ refused: 'view-gone' });
		});

		it('should refuse when the view has no filter that asks anything', () => {
			expect(withFilterSaved(base, { ...request, view: 'Plain', filter: undefined })).toEqual({ refused: 'no-filter' });
			expect(withFilterSaved(base, { ...request, view: 'Asks nothing', filter: { and: [] } })).toEqual({ refused: 'no-filter' });
			expect(withFilterSaved(base, { ...request, view: 'Plain' })).toEqual({ refused: 'no-filter' });
		});

		it('should refuse when the filter of the view is no longer the one that was to be saved', () => {
			expect(withFilterSaved(base, { ...request, filter: { and: [high] } })).toEqual({ refused: 'filter-changed' });
			expect(withFilterSaved(base, { ...request, filter: { and: [tagged, high] } })).toEqual({ refused: 'filter-changed' });
			expect(withFilterSaved(base, { ...request, filter: { or: [tagged] } })).toEqual({ refused: 'filter-changed' });
			expect(withFilterSaved(base, { ...request, filter: tagged })).toEqual({ refused: 'filter-changed' });
		});

		it('should refuse a caption the base already defines a quick filter with, whatever its capitals', () => {
			expect(withFilterSaved(base, { ...request, caption: 'High' })).toEqual({ refused: 'caption-taken' });
			expect(withFilterSaved(base, { ...request, caption: 'hIGH' })).toEqual({ refused: 'caption-taken' });
		});

		it('should refuse when the base keeps something else than a list where its quick filters or the choices of the view go', () => {
			const withSection = (quickFilters: unknown) => ({ ...base, quickFilters });
			const withChoices = (quickFilters: unknown) => ({ views: [{ type: 'table', name: 'Everything', filters: { and: [tagged] }, quickFilters }] });

			expect(withFilterSaved(withSection('something of its own'), request)).toEqual({ refused: 'not-a-list' });
			expect(withFilterSaved(withSection({ Project: tagged }), request)).toEqual({ refused: 'not-a-list' });
			expect(withFilterSaved(withChoices('Project'), request)).toEqual({ refused: 'not-a-list' });
		});
	});
});
