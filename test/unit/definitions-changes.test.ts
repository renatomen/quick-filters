import { describe, expect, it } from 'vitest';
import { captionOfAnother, captionTaken, savableOf, withChoiceAdded, withChoicePinned, withChoiceRemoved, withCopyDiscarded, withCriteriaCopied, withFilterSaved, withQuickFilterDeleted, withQuickFilterRenamed } from '../../src/definitions/changes';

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

describe('saving the filter of a view over a quick filter the base already defines', () => {
	const base = {
		quickFilters: [
			{ caption: 'Open', criteria: 'status == "open"' },
			{ caption: 'Project', criteria: high, note: 'kept' },
			{ caption: 'Late', criteria: 'due < today()' },
		],
		views: [
			{ type: 'table', name: 'Everything', filters: { and: [tagged] }, quickFilters: [{ caption: 'Open', pinned: true }] },
			{ type: 'table', name: 'Other', quickFilters: [{ caption: 'Project', pinned: false }] },
		],
	};
	const request = { view: 'Everything', caption: 'Project', filter: { and: [tagged] }, replace: true };

	it('should give that quick filter what was saved as its criteria, where it is, and leave the others as they are', () => {
		expect(withFilterSaved(base, request)).toEqual({
			caption: 'Project',
			base: {
				quickFilters: [
					{ caption: 'Open', criteria: 'status == "open"' },
					{ caption: 'Project', criteria: tagged, note: 'kept' },
					{ caption: 'Late', criteria: 'due < today()' },
				],
				views: [
					{
						type: 'table',
						name: 'Everything',
						quickFilters: [
							{ caption: 'Open', pinned: true },
							{ caption: 'Project', pinned: true },
						],
					},
					{ type: 'table', name: 'Other', quickFilters: [{ caption: 'Project', pinned: false }] },
				],
			},
		});
	});

	it('should keep the caption as the base spells it, whatever the capitals of the caption asked for', () => {
		const saved = withFilterSaved(base, { ...request, caption: '  pROJECT ' });

		expect(saved).toMatchObject({
			caption: 'Project',
			base: { quickFilters: [{}, { caption: 'Project', criteria: tagged }, {}], views: [{ quickFilters: [{}, { caption: 'Project', pinned: true }] }, {}] },
		});
	});

	it('should pin the choice the view already has of it, where it is', () => {
		const offering = {
			...base,
			views: [
				{
					type: 'table',
					name: 'Everything',
					filters: { and: [tagged] },
					quickFilters: [
						{ caption: 'project', pinned: false },
						{ caption: 'Open', pinned: true },
					],
				},
			],
		};

		expect(withFilterSaved(offering, request)).toMatchObject({
			base: {
				views: [
					{
						quickFilters: [
							{ caption: 'Project', pinned: true },
							{ caption: 'Open', pinned: true },
						],
					},
				],
			},
		});
	});

	it('should define the quick filter when the base does not define one with the caption after all', () => {
		const saved = withFilterSaved(base, { ...request, caption: 'Tagged' });

		expect(saved).toMatchObject({ caption: 'Tagged', base: { quickFilters: [{}, {}, {}, { caption: 'Tagged', criteria: tagged }] } });
	});

	it('should refuse the caption unless replacing was asked for', () => {
		expect(withFilterSaved(base, { ...request, replace: false })).toEqual({ refused: 'caption-taken' });
		expect(withFilterSaved(base, { view: 'Everything', caption: 'Project', filter: { and: [tagged] } })).toEqual({ refused: 'caption-taken' });
	});

	it('should leave what it was given as it was', () => {
		const before = structuredClone(base);

		withFilterSaved(base, request);

		expect(base).toEqual(before);
	});
});

describe('whether a base already defines a quick filter with a caption', () => {
	const base = { quickFilters: [{ caption: 'Open', criteria: 'status == "open"' }, { caption: ' Project ' }, 'not an entry'] };

	it('should give the caption as the base spells it, whatever the capitals and the blanks around the caption asked about', () => {
		expect(captionTaken(base, 'open')).toBe('Open');
		expect(captionTaken(base, '  OPEN ')).toBe('Open');
		// An entry counts by its caption alone: one that cannot be read as a quick filter still holds the caption in the file.
		expect(captionTaken(base, 'project')).toBe('Project');
	});

	it('should give nothing for a caption the base defines no quick filter with, or when it keeps no list of them', () => {
		expect(captionTaken(base, 'Late')).toBeUndefined();
		expect(captionTaken(base, '')).toBeUndefined();
		expect(captionTaken({ views: [] }, 'Open')).toBeUndefined();
		expect(captionTaken({ quickFilters: { Open: 'x' } }, 'Open')).toBeUndefined();
		expect(captionTaken(null, 'Open')).toBeUndefined();
	});
});

describe('what saving the filter of a view leaves alone', () => {
	const projects = {
		type: 'table',
		name: 'Projects',
		filters: { and: [tagged, high] },
		order: ['file.name', 'note.priority', 'formula.age'],
		sort: [{ property: 'file.name', direction: 'ASC' }],
		limit: 20,
		columnSize: { 'file.name': 240 },
		summaries: { 'note.priority': 'Filled' },
		somethingOfAnotherPlugin: { kept: true },
	};
	const cards = { type: 'cards', name: 'Cards', filters: { or: [high, tagged] }, quickFilters: [{ caption: 'Open', pinned: false }], image: 'note.cover' };
	const plain = { type: 'table', name: 'Plain' };
	const base = {
		filters: { or: [tagged, 'file.hasTag("idea")'] },
		formulas: { age: '(today() - file.ctime).days' },
		properties: { 'note.priority': { displayName: 'Priority' }, 'formula.age': { displayName: 'Age' } },
		quickFilters: [{ caption: 'Open', criteria: 'status == "open"' }],
		summaries: { spread: 'values.max() - values.min()' },
		somethingElse: { kept: ['as', 'it', 'is'], count: 3, nothing: null },
		views: [cards, projects, plain],
	};
	const { filters: _whole, ...projectsWithoutItsFilter } = projects;

	it('should hand on every other section of the base, every other view, and every other key of the view, as they were and in the order they were', () => {
		const saved = withFilterSaved(base, { view: 'Projects', caption: 'Project', filter: projects.filters });

		const expected = {
			...base,
			quickFilters: [...base.quickFilters, { caption: 'Project', criteria: projects.filters }],
			views: [cards, { ...projectsWithoutItsFilter, quickFilters: [{ caption: 'Project', pinned: true }] }, plain],
		};
		expect(saved).toEqual({ caption: 'Project', base: expected });
		// The order of keys is part of how a file reads; equality of maps does not look at it.
		expect(JSON.stringify((saved as { base: unknown }).base)).toBe(JSON.stringify(expected));
	});

	it('should hand on the same when one condition is saved, with the filter of the view where it was among its keys', () => {
		const saved = withFilterSaved(base, { view: 'Projects', caption: 'High', filter: projects.filters, condition: 1 });

		const expected = {
			...base,
			quickFilters: [...base.quickFilters, { caption: 'High', criteria: high }],
			views: [cards, { ...projects, filters: { and: [tagged] }, quickFilters: [{ caption: 'High', pinned: true }] }, plain],
		};
		expect(JSON.stringify((saved as { base: unknown }).base)).toBe(JSON.stringify(expected));
	});

	it('should hand on the same when a quick filter is replaced, and never touch the filter of the base itself', () => {
		const saved = withFilterSaved(base, { view: 'Projects', caption: 'open', filter: projects.filters, replace: true });

		const expected = {
			...base,
			quickFilters: [{ caption: 'Open', criteria: projects.filters }],
			views: [cards, { ...projectsWithoutItsFilter, quickFilters: [{ caption: 'Open', pinned: true }] }, plain],
		};
		expect(JSON.stringify((saved as { base: unknown }).base)).toBe(JSON.stringify(expected));
		expect((saved as { base: { filters: unknown } }).base.filters).toBe(base.filters);
	});
});

describe('editing a quick filter: a copy of its criteria put into the filter of a view', () => {
	const either = { or: [tagged, high] };
	const defining = (view: Record<string, unknown>): Record<string, unknown> => ({
		quickFilters: [
			{ caption: 'Project', criteria: tagged },
			{ caption: 'Either', criteria: either, note: 'kept' },
		],
		views: [{ type: 'table', name: 'Other', filters: high }, view],
	});
	const viewAfter = (copied: unknown): Record<string, unknown> => (copied as { base: { views: Record<string, unknown>[] } }).base.views[1] ?? {};

	it('should give a view with no filter the copy as the one condition it requires, where Bases writes the filter of a view', () => {
		const base = defining({ type: 'table', name: 'Everything', order: ['file.name'], quickFilters: [{ caption: 'Project', pinned: true }] });

		const copied = withCriteriaCopied(base, { view: 'Everything', caption: 'Project' });

		expect(copied).toEqual({
			caption: 'Project',
			at: 0,
			before: undefined,
			base: defining({ type: 'table', name: 'Everything', filters: { and: [tagged] }, order: ['file.name'], quickFilters: [{ caption: 'Project', pinned: true }] }),
		});
		expect(Object.keys(viewAfter(copied))).toEqual(['type', 'name', 'filters', 'order', 'quickFilters']);
	});

	it('should count a filter that asks nothing as no filter, and remember it as it was', () => {
		for (const nothing of [null, '', '  ', { and: [] }]) {
			const copied = withCriteriaCopied(defining({ type: 'table', name: 'Everything', filters: nothing, limit: 5 }), { view: 'Everything', caption: 'Project' });

			expect(copied).toMatchObject({ at: 0, before: nothing });
			expect(viewAfter(copied)).toEqual({ type: 'table', name: 'Everything', filters: { and: [tagged] }, limit: 5 });
		}
	});

	it('should add the copy after the conditions of a filter that requires all of its conditions', () => {
		const copied = withCriteriaCopied(defining({ type: 'table', name: 'Everything', filters: { and: [high, 'status == "open"'] }, limit: 5 }), { view: 'Everything', caption: 'Project' });

		expect(copied).toMatchObject({ at: 2, before: { and: [high, 'status == "open"'] } });
		expect(viewAfter(copied)).toEqual({ type: 'table', name: 'Everything', filters: { and: [high, 'status == "open"', tagged] }, limit: 5 });
		expect(withCriteriaCopied(defining({ type: 'table', name: 'Everything', filters: { and: [high] } }), { view: 'Everything', caption: 'Project' })).toMatchObject({ at: 1 });
	});

	it('should have any other filter become all of what it was and the copy', () => {
		for (const filter of [high, { or: [high, 'status == "open"'] }, { not: [high] }, { and: [high], or: [tagged] }]) {
			const copied = withCriteriaCopied(defining({ type: 'table', name: 'Everything', filters: filter }), { view: 'Everything', caption: 'Project' });

			expect(copied).toMatchObject({ at: 1, before: filter });
			expect(viewAfter(copied).filters).toEqual({ and: [filter, tagged] });
		}
	});

	it('should copy criteria that are a group, and leave the quick filter what it was', () => {
		const base = defining({ type: 'table', name: 'Everything', filters: { and: [high] } });

		const copied = withCriteriaCopied(base, { view: 'Everything', caption: 'Either' });

		const filters = viewAfter(copied).filters as { and: unknown[] };
		expect(filters).toEqual({ and: [high, either] });
		// A copy: what is changed in the view is not the criteria of the quick filter, and a file names nothing twice.
		expect(filters.and[1]).not.toBe(either);
		expect((copied as { base: { quickFilters: unknown[] } }).base.quickFilters).toEqual(base.quickFilters);
	});

	it('should find the quick filter whatever the capitals of the caption, and answer with the caption as the base spells it', () => {
		const copied = withCriteriaCopied(defining({ type: 'table', name: 'Everything' }), { view: 'Everything', caption: ' project ' });

		expect(copied).toMatchObject({ caption: 'Project', at: 0 });
	});

	it('should refuse when the base has no such view, or defines no such quick filter with criteria to copy', () => {
		const base = defining({ type: 'table', name: 'Everything' });

		expect(withCriteriaCopied(base, { view: 'Gone', caption: 'Project' })).toEqual({ refused: 'view-gone' });
		expect(withCriteriaCopied(null, { view: 'Everything', caption: 'Project' })).toEqual({ refused: 'view-gone' });
		expect(withCriteriaCopied(base, { view: 'Everything', caption: 'High' })).toEqual({ refused: 'not-defined' });
		expect(withCriteriaCopied({ quickFilters: 'Project', views: [{ type: 'table', name: 'Everything' }] }, { view: 'Everything', caption: 'Project' })).toEqual({ refused: 'not-defined' });
		for (const criteria of [undefined, null, '', '  ', {}, [tagged], 7]) {
			const without = { quickFilters: [{ caption: 'Project', criteria }], views: [{ type: 'table', name: 'Everything' }] };
			expect(withCriteriaCopied(without, { view: 'Everything', caption: 'Project' })).toEqual({ refused: 'not-defined' });
		}
	});

	it('should leave what it was given as it was, and everything else in the base as it was given, in its order', () => {
		const base = { filters: 'file.ext == "md"', formulas: { letters: 'file.name.length' }, somethingElse: { kept: true }, ...defining({ type: 'table', name: 'Everything', filters: high }) };
		const before = structuredClone(base);

		const copied = withCriteriaCopied(base, { view: 'Everything', caption: 'Project' });

		expect(base).toEqual(before);
		expect(JSON.stringify((copied as { base: unknown }).base)).toEqual(
			JSON.stringify({ ...before, views: [{ type: 'table', name: 'Other', filters: high }, { type: 'table', name: 'Everything', filters: { and: [high, tagged] } }] }),
		);
	});
});

describe('discarding the copy of a quick filter that is being edited in a view', () => {
	const open = 'status == "open"';
	const changed = 'file.hasTag("client")';
	const holding = (view: Record<string, unknown>): Record<string, unknown> => ({
		quickFilters: [{ caption: 'Project', criteria: tagged }],
		views: [{ type: 'table', name: 'Other', filters: { and: [high, tagged] } }, view],
	});
	const viewAfter = (discarded: unknown): Record<string, unknown> => (discarded as { base: { views: Record<string, unknown>[] } }).base.views[1] ?? {};

	it('should give a view that had no filter its entry back without one, whatever the copy was changed to', () => {
		const base = holding({ type: 'table', name: 'Everything', filters: { and: [changed] }, order: ['file.name'] });

		const discarded = withCopyDiscarded(base, { view: 'Everything', at: 0, before: undefined });

		expect(discarded).toEqual({ base: holding({ type: 'table', name: 'Everything', order: ['file.name'] }) });
		expect(Object.keys(viewAfter(discarded))).toEqual(['type', 'name', 'order']);
	});

	it('should give a view the filter it had before, in the shape it had, when what is left is what that filter required', () => {
		for (const before of [high, { and: [high] }, { and: [high, open] }, { or: [high, open] }, { not: [high] }, null, '', { and: [] }]) {
			// As `withCriteriaCopied` leaves the view, with the copy changed since.
			const edited = withCriteriaCopied(holding({ type: 'table', name: 'Everything', filters: before, limit: 5 }), { view: 'Everything', caption: 'Project' });
			if ('refused' in edited) {
				throw new Error('The copy was refused');
			}
			const filters = (viewAfter(edited).filters as { and: unknown[] }).and;
			filters[edited.at] = changed;

			const discarded = withCopyDiscarded(edited.base, { view: 'Everything', at: edited.at, before });

			expect(viewAfter(discarded)).toEqual({ type: 'table', name: 'Everything', filters: before, limit: 5 });
		}
	});

	it('should leave the view requiring what else it requires now, when that is not what its filter was before', () => {
		const base = holding({ type: 'table', name: 'Everything', filters: { and: [high, changed, open] }, limit: 5 });

		const discarded = withCopyDiscarded(base, { view: 'Everything', at: 1, before: high });

		expect(viewAfter(discarded)).toEqual({ type: 'table', name: 'Everything', filters: { and: [high, open] }, limit: 5 });
	});

	it('should refuse when the filter of the view has no condition where the copy was put, and when the base has no such view', () => {
		expect(withCopyDiscarded(holding({ type: 'table', name: 'Everything', filters: { and: [high] } }), { view: 'Everything', at: 1, before: high })).toEqual({ refused: 'copy-gone' });
		for (const filters of [undefined, null, changed, { or: [high, changed] }, { and: [high, changed], or: [open] }, { and: 'none' }]) {
			expect(withCopyDiscarded(holding({ type: 'table', name: 'Everything', filters }), { view: 'Everything', at: 1, before: high })).toEqual({ refused: 'copy-gone' });
		}
		expect(withCopyDiscarded(holding({ type: 'table', name: 'Everything', filters: { and: [changed] } }), { view: 'Gone', at: 0, before: undefined })).toEqual({ refused: 'view-gone' });
		expect(withCopyDiscarded('not a base', { view: 'Everything', at: 0, before: undefined })).toEqual({ refused: 'view-gone' });
	});

	it('should leave what it was given as it was, and everything else in the base as it was given, in its order', () => {
		const base = { filters: 'file.ext == "md"', formulas: { letters: 'file.name.length' }, ...holding({ type: 'table', name: 'Everything', filters: { and: [high, changed] }, limit: 5 }) };
		const before = structuredClone(base);

		const discarded = withCopyDiscarded(base, { view: 'Everything', at: 1, before: { and: [high] } });

		expect(base).toEqual(before);
		expect(JSON.stringify((discarded as { base: unknown }).base)).toEqual(
			JSON.stringify({ ...before, views: [{ type: 'table', name: 'Other', filters: { and: [high, tagged] } }, { type: 'table', name: 'Everything', filters: { and: [high] }, limit: 5 }] }),
		);
	});
});

describe('whether another quick filter of a base has a caption', () => {
	const base = { quickFilters: [{ caption: 'Project', criteria: tagged }, { caption: ' High ', criteria: high }, 'not a quick filter'] };

	it('should be told with the caption as the base spells it, whatever the capitals asked for', () => {
		expect(captionOfAnother(base, 'Project', 'high')).toBe('High');
		expect(captionOfAnother(base, 'High', ' PROJECT ')).toBe('Project');
	});

	it('should not be told of the quick filter itself, nor of a caption no quick filter has', () => {
		expect(captionOfAnother(base, 'Project', 'PROJECT')).toBeUndefined();
		expect(captionOfAnother(base, 'project', 'Project')).toBeUndefined();
		expect(captionOfAnother(base, 'Project', 'Client')).toBeUndefined();
		expect(captionOfAnother({ views: [] }, 'Project', 'High')).toBeUndefined();
		expect(captionOfAnother(null, 'Project', 'High')).toBeUndefined();
	});

	it('should be told of a quick filter with that caption when the base does not define the one that is asked about', () => {
		expect(captionOfAnother(base, 'Client', 'project')).toBe('Project');
	});
});

describe('renaming a quick filter', () => {
	const defining = (): Record<string, unknown> => ({
		filters: 'file.inFolder("Work")',
		quickFilters: [
			{ caption: 'Project', criteria: tagged, remark: 'kept' },
			{ caption: 'High', criteria: high },
		],
		views: [
			{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High' }, { pinned: true, caption: 'Project' }], order: ['file.name'] },
			{ type: 'cards', name: 'Mine', filters: tagged, quickFilters: [{ caption: 'Project' }] },
			{ type: 'table', name: 'Bare' },
		],
	});

	it('should give it the new caption where the base defines it and in every view that offers it, pinned as it was and in its place', () => {
		const renamed = withQuickFilterRenamed(defining(), { caption: 'Project', to: 'Projects' });

		expect(renamed).toEqual({
			from: 'Project',
			to: 'Projects',
			base: {
				filters: 'file.inFolder("Work")',
				quickFilters: [
					{ caption: 'Projects', criteria: tagged, remark: 'kept' },
					{ caption: 'High', criteria: high },
				],
				views: [
					{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High' }, { pinned: true, caption: 'Projects' }], order: ['file.name'] },
					{ type: 'cards', name: 'Mine', filters: tagged, quickFilters: [{ caption: 'Projects' }] },
					{ type: 'table', name: 'Bare' },
				],
			},
		});
	});

	it('should leave everything in the order it was given, and what it was given as it was', () => {
		const given = defining();
		const renamed = withQuickFilterRenamed(given, { caption: 'Project', to: 'Projects' });

		// Written out, the two differ in the caption and in nothing else: no key has moved.
		expect(JSON.stringify('base' in renamed && renamed.base)).toBe(JSON.stringify(defining()).replaceAll('"Project"', '"Projects"'));
		expect(given).toEqual(defining());
	});

	it('should take the new caption without the blanks around it, and find the quick filter whatever the capitals it is asked for with', () => {
		const renamed = withQuickFilterRenamed(defining(), { caption: 'project', to: '  Projects ' });

		expect(renamed).toMatchObject({ from: 'Project', to: 'Projects' });
	});

	it('should allow its own caption with other capitals', () => {
		const renamed = withQuickFilterRenamed(defining(), { caption: 'Project', to: 'PROJECT' });

		expect(renamed).toMatchObject({
			from: 'Project',
			to: 'PROJECT',
			base: { quickFilters: [{ caption: 'PROJECT' }, { caption: 'High' }], views: [{ quickFilters: [{ caption: 'High' }, { caption: 'PROJECT' }] }, { quickFilters: [{ caption: 'PROJECT' }] }, {}] },
		});
	});

	it('should leave alone what a view holds that is not a choice of that quick filter, and a base with no views', () => {
		const odd = {
			quickFilters: [{ caption: 'Project', criteria: tagged }],
			views: [{ name: 'Odd', quickFilters: 'Project' }, 'not a view', { name: 'Other', quickFilters: ['Project', { caption: 'project' }, { caption: 'High' }] }],
		};
		expect(withQuickFilterRenamed(odd, { caption: 'Project', to: 'Projects' })).toMatchObject({
			base: { views: [{ name: 'Odd', quickFilters: 'Project' }, 'not a view', { name: 'Other', quickFilters: ['Project', { caption: 'project' }, { caption: 'High' }] }] },
		});

		const renamed = withQuickFilterRenamed({ quickFilters: [{ caption: 'Project', criteria: tagged }] }, { caption: 'Project', to: 'Projects' });
		expect(renamed).toEqual({ from: 'Project', to: 'Projects', base: { quickFilters: [{ caption: 'Projects', criteria: tagged }] } });
	});

	describe('when it cannot be done to the base as it is', () => {
		it('should refuse a caption with nothing in it', () => {
			expect(withQuickFilterRenamed(defining(), { caption: 'Project', to: '  ' })).toEqual({ refused: 'no-caption' });
		});

		it('should refuse when the base defines no quick filter with the caption that is to be renamed', () => {
			expect(withQuickFilterRenamed(defining(), { caption: 'Client', to: 'Clients' })).toEqual({ refused: 'not-defined' });
			expect(withQuickFilterRenamed({ views: [] }, { caption: 'Project', to: 'Projects' })).toEqual({ refused: 'not-defined' });
			expect(withQuickFilterRenamed({ quickFilters: 'Project' }, { caption: 'Project', to: 'Projects' })).toEqual({ refused: 'not-defined' });
			expect(withQuickFilterRenamed(null, { caption: 'Project', to: 'Projects' })).toEqual({ refused: 'not-defined' });
		});

		it('should refuse the caption of another quick filter of the base, whatever its capitals', () => {
			expect(withQuickFilterRenamed(defining(), { caption: 'Project', to: 'High' })).toEqual({ refused: 'caption-taken' });
			expect(withQuickFilterRenamed(defining(), { caption: 'Project', to: ' high ' })).toEqual({ refused: 'caption-taken' });
		});

		it('should refuse the caption the quick filter has already, letter for letter', () => {
			expect(withQuickFilterRenamed(defining(), { caption: 'Project', to: 'Project' })).toEqual({ refused: 'same-caption' });
			expect(withQuickFilterRenamed(defining(), { caption: 'project', to: ' Project ' })).toEqual({ refused: 'same-caption' });
		});
	});
});

describe('deleting a quick filter', () => {
	const defining = (): Record<string, unknown> => ({
		filters: 'file.inFolder("Work")',
		quickFilters: [
			{ caption: 'Project', criteria: tagged },
			{ caption: 'High', criteria: high },
		],
		views: [
			{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High' }, { caption: 'Project', pinned: true }], order: ['file.name'] },
			{ type: 'cards', name: 'Mine', filters: tagged, quickFilters: [{ caption: 'Project' }] },
			{ type: 'table', name: 'Bare' },
		],
	});

	it('should take it out of what the base defines and out of every view that offers it, and keep the rest in the order it was', () => {
		const deleted = withQuickFilterDeleted(defining(), { caption: 'Project' });

		expect(deleted).toEqual({
			caption: 'Project',
			base: {
				filters: 'file.inFolder("Work")',
				quickFilters: [{ caption: 'High', criteria: high }],
				views: [
					{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High' }], order: ['file.name'] },
					// A view that offered nothing else keeps its list, with nothing in it.
					{ type: 'cards', name: 'Mine', filters: tagged, quickFilters: [] },
					{ type: 'table', name: 'Bare' },
				],
			},
		});
		expect(Object.keys('base' in deleted ? (deleted.base as object) : {})).toEqual(['filters', 'quickFilters', 'views']);
	});

	it('should find it whatever the capitals it is asked for with, tell the caption the base spelled it with, and leave what it was given as it was', () => {
		const given = defining();

		expect(withQuickFilterDeleted(given, { caption: ' project ' })).toMatchObject({ caption: 'Project', base: { quickFilters: [{ caption: 'High' }] } });
		expect(given).toEqual(defining());
	});

	it('should leave alone what a view holds that is not a choice of that quick filter, and a base with no views', () => {
		const odd = {
			quickFilters: [{ caption: 'Project', criteria: tagged }],
			views: [{ name: 'Odd', quickFilters: 'Project' }, 'not a view', { name: 'Other', quickFilters: ['Project', { caption: 'project' }, { caption: 'Project', pinned: true }] }],
		};
		expect(withQuickFilterDeleted(odd, { caption: 'Project' })).toEqual({
			caption: 'Project',
			base: { quickFilters: [], views: [{ name: 'Odd', quickFilters: 'Project' }, 'not a view', { name: 'Other', quickFilters: ['Project', { caption: 'project' }] }] },
		});

		expect(withQuickFilterDeleted({ quickFilters: [{ caption: 'Project', criteria: tagged }] }, { caption: 'Project' })).toEqual({ caption: 'Project', base: { quickFilters: [] } });
	});

	it('should refuse when the base defines no quick filter with that caption', () => {
		expect(withQuickFilterDeleted(defining(), { caption: 'Client' })).toEqual({ refused: 'not-defined' });
		expect(withQuickFilterDeleted({ views: [{ name: 'Everything', quickFilters: [{ caption: 'Project' }] }] }, { caption: 'Project' })).toEqual({ refused: 'not-defined' });
		expect(withQuickFilterDeleted({ quickFilters: 'Project' }, { caption: 'Project' })).toEqual({ refused: 'not-defined' });
		expect(withQuickFilterDeleted(null, { caption: 'Project' })).toEqual({ refused: 'not-defined' });
	});
});

describe('removing a quick filter from a view', () => {
	const offering = (): Record<string, unknown> => ({
		quickFilters: [
			{ caption: 'Project', criteria: tagged },
			{ caption: 'High', criteria: high },
		],
		views: [
			{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'Project', pinned: true }, { caption: 'High' }], order: ['file.name'] },
			{ type: 'cards', name: 'Mine', filters: tagged, quickFilters: [{ caption: 'Project', pinned: true }] },
		],
	});

	it('should take the choice of it out of that view only, and leave it defined and offered by the other views', () => {
		const removed = withChoiceRemoved(offering(), { view: 'Everything', caption: 'Project' });

		expect(removed).toEqual({
			base: {
				quickFilters: [
					{ caption: 'Project', criteria: tagged },
					{ caption: 'High', criteria: high },
				],
				views: [
					{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High' }], order: ['file.name'] },
					{ type: 'cards', name: 'Mine', filters: tagged, quickFilters: [{ caption: 'Project', pinned: true }] },
				],
			},
		});
		const views = 'base' in removed ? (removed.base as { views: object[] }).views : [];
		expect(views.map((view) => Object.keys(view))).toEqual([
			['type', 'name', 'quickFilters', 'order'],
			['type', 'name', 'filters', 'quickFilters'],
		]);
	});

	it('should leave an empty list where the view offered nothing else, find the quick filter whatever the capitals it is asked for with, and leave what it was given as it was', () => {
		const given = offering();

		expect(withChoiceRemoved(given, { view: 'Mine', caption: ' project ' })).toMatchObject({ base: { views: [{ name: 'Everything', quickFilters: [{ caption: 'Project', pinned: true }, { caption: 'High' }] }, { name: 'Mine', quickFilters: [] }] } });
		expect(given).toEqual(offering());
	});

	it('should refuse when the base has no such view, or the view does not offer the quick filter', () => {
		expect(withChoiceRemoved(offering(), { view: 'Gone', caption: 'Project' })).toEqual({ refused: 'view-gone' });
		expect(withChoiceRemoved(null, { view: 'Mine', caption: 'Project' })).toEqual({ refused: 'view-gone' });
		expect(withChoiceRemoved(offering(), { view: 'Mine', caption: 'High' })).toEqual({ refused: 'not-offered' });
		expect(withChoiceRemoved(offering(), { view: 'Mine', caption: 'Client' })).toEqual({ refused: 'not-offered' });
		// A choice of a caption the base does not define offers nothing.
		expect(withChoiceRemoved({ views: [{ name: 'Mine', quickFilters: [{ caption: 'Project' }] }] }, { view: 'Mine', caption: 'Project' })).toEqual({ refused: 'not-offered' });
	});
});

describe('pinning and unpinning a quick filter in a view', () => {
	const offering = (): Record<string, unknown> => ({
		quickFilters: [
			{ caption: 'Project', criteria: tagged },
			{ caption: 'High', criteria: high },
		],
		views: [
			{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High' }, { caption: 'Project', pinned: true, note: 'kept' }], order: ['file.name'] },
			{ type: 'cards', name: 'Mine', quickFilters: [{ caption: 'High', pinned: false }] },
		],
	});

	it('should have the view pin it, in its place among the choices of that view only, with whatever else the choice holds', () => {
		expect(withChoicePinned(offering(), { view: 'Everything', caption: 'High', pinned: true })).toEqual({
			base: {
				quickFilters: [
					{ caption: 'Project', criteria: tagged },
					{ caption: 'High', criteria: high },
				],
				views: [
					{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High', pinned: true }, { caption: 'Project', pinned: true, note: 'kept' }], order: ['file.name'] },
					{ type: 'cards', name: 'Mine', quickFilters: [{ caption: 'High', pinned: false }] },
				],
			},
		});
	});

	it('should have the view no longer pin it, saying so, with the keys of the choice in their order', () => {
		const unpinned = withChoicePinned(offering(), { view: 'Everything', caption: 'project', pinned: false });

		expect(unpinned).toMatchObject({ base: { views: [{ quickFilters: [{ caption: 'High' }, { caption: 'Project', pinned: false, note: 'kept' }] }, { name: 'Mine' }] } });
		const choices = 'base' in unpinned ? (unpinned.base as { views: { quickFilters: object[] }[] }).views[0]?.quickFilters : [];
		expect(Object.keys(choices?.[1] ?? {})).toEqual(['caption', 'pinned', 'note']);
	});

	it('should leave what it was given as it was', () => {
		const given = offering();

		withChoicePinned(given, { view: 'Everything', caption: 'High', pinned: true });

		expect(given).toEqual(offering());
	});

	it('should refuse when the view pins it already, or does not, as asked', () => {
		expect(withChoicePinned(offering(), { view: 'Everything', caption: 'Project', pinned: true })).toEqual({ refused: 'as-asked' });
		expect(withChoicePinned(offering(), { view: 'Everything', caption: 'High', pinned: false })).toEqual({ refused: 'as-asked' });
		expect(withChoicePinned(offering(), { view: 'Mine', caption: 'High', pinned: false })).toEqual({ refused: 'as-asked' });
	});

	it('should refuse when the base has no such view, or the view does not offer the quick filter', () => {
		expect(withChoicePinned(offering(), { view: 'Gone', caption: 'High', pinned: true })).toEqual({ refused: 'view-gone' });
		expect(withChoicePinned(offering(), { view: 'Mine', caption: 'Project', pinned: true })).toEqual({ refused: 'not-offered' });
	});
});

describe('adding a quick filter to a view', () => {
	const defining = (): Record<string, unknown> => ({
		quickFilters: [
			{ caption: 'Project', criteria: tagged },
			{ caption: 'High', criteria: high },
		],
		views: [
			{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High', pinned: true }], order: ['file.name'] },
			{ type: 'cards', name: 'Bare', order: ['file.name'] },
		],
	});

	it('should have the view offer it, not pinned, after the choices it makes, and answer with the caption the base spells it with', () => {
		expect(withChoiceAdded(defining(), { view: 'Everything', caption: 'project' })).toEqual({
			caption: 'Project',
			base: {
				quickFilters: [
					{ caption: 'Project', criteria: tagged },
					{ caption: 'High', criteria: high },
				],
				views: [
					{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High', pinned: true }, { caption: 'Project', pinned: false }], order: ['file.name'] },
					{ type: 'cards', name: 'Bare', order: ['file.name'] },
				],
			},
		});
	});

	it('should give a view that makes no choices a list of them, after its other keys, and leave what it was given as it was', () => {
		const given = defining();

		const added = withChoiceAdded(given, { view: 'Bare', caption: 'High' });

		expect(added).toMatchObject({ caption: 'High', base: { views: [{ name: 'Everything' }, { type: 'cards', name: 'Bare', order: ['file.name'], quickFilters: [{ caption: 'High', pinned: false }] }] } });
		const views = 'base' in added ? (added.base as { views: object[] }).views : [];
		expect(Object.keys(views[1] ?? {})).toEqual(['type', 'name', 'order', 'quickFilters']);
		expect(given).toEqual(defining());
	});

	it('should refuse when the base has no such view, defines no such quick filter, or the view offers it already', () => {
		expect(withChoiceAdded(defining(), { view: 'Gone', caption: 'Project' })).toEqual({ refused: 'view-gone' });
		expect(withChoiceAdded(defining(), { view: 'Everything', caption: 'Client' })).toEqual({ refused: 'not-defined' });
		expect(withChoiceAdded(defining(), { view: 'Everything', caption: 'HIGH' })).toEqual({ refused: 'offered-already' });
	});

	it('should refuse a view that keeps something else than a list where its choices go', () => {
		expect(withChoiceAdded({ quickFilters: [{ caption: 'Project', criteria: tagged }], views: [{ name: 'Odd', quickFilters: 'Project' }] }, { view: 'Odd', caption: 'Project' })).toEqual({ refused: 'not-a-list' });
	});
});
