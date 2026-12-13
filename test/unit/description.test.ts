import { describe, expect, it } from 'vitest';
import { readDefinitions } from '../../src/definitions/reader';
import { withQuickFilterCreated, withQuickFilterRevised } from '../../src/definitions/changes';

const criteria = { and: ['priority == "low"'] };
const original = { caption: 'Low', criteria, description: 'Can wait' };
const views = [{ name: 'Open', quickFilters: [{ caption: 'Low', pinned: true }] }];
const base = { quickFilters: [{ ...original, custom: 7 }], views };
const request = { original, criteria: 'priority == "low"', views: ['Open'], description: 'Next week' };

describe('A quick filter description', () => {
	it('should read a plain text description without treating markup as a field', () => {
		const text = '<b>Later</b>';
		const filter = { caption: 'Low', criteria };
		expect(readDefinitions({ quickFilters: [{ ...filter, description: text }, { ...filter, description: 42 }] }))
			.toEqual([{ ...filter, description: text }, filter]);
	});

	it('should omit a blank description when creating', () => {
		const fresh = { views: [{ name: 'Open' }] };
		const low = { view: 'Open', caption: 'Low', criteria };
		expect(withQuickFilterCreated(fresh, { ...low, description: '   ' })).toEqual(withQuickFilterCreated(fresh, low));
	});

	it('should edit just the description and preserve original criteria, metadata and pins', () => {
		expect(withQuickFilterRevised(base, request)).toEqual({
			base: { quickFilters: [{ ...original, description: 'Next week', custom: 7 }], views },
		});
	});

	it('should remove a cleared description without rewriting the criterion', () => {
		expect(withQuickFilterRevised(base, { ...request, description: '' })).toEqual({
			base: { quickFilters: [{ caption: 'Low', criteria, custom: 7 }], views },
		});
	});

	it('should refuse to overwrite a concurrent description edit', () => {
		const newer = { ...base, quickFilters: [{ ...original, description: 'Next month' }] };
		expect(withQuickFilterRevised(newer, request)).toEqual({ refused: 'filter-changed' });
	});

	it('should preserve an unknown field when the user leaves the description alone', () => {
		const filter = { caption: 'Low', criteria };
		const handWritten = { ...base, quickFilters: [{ ...filter, description: { note: 'custom' } }] };
		expect(withQuickFilterRevised(handWritten, { ...request, original: filter, description: '' })).toEqual({ refused: 'unchanged' });
		expect(withQuickFilterRevised(handWritten, { ...request, original: filter })).toEqual({ refused: 'filter-changed' });
	});
});
