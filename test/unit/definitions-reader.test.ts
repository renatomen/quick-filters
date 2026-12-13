import { describe, expect, it } from 'vitest';
import { countViewsOffering, filterOnOneLine, readDefinitions, readNotOffered, readOffered, readViewFilter } from '../../src/definitions/reader';

describe('reading the quick filters a base defines', () => {
	it('should return the caption and criteria of a well-formed definition', () => {
		const base = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ type: 'table', name: 'Everything' }],
		};

		expect(readDefinitions(base)).toEqual([{ caption: 'Project', criteria: 'file.hasTag("project")' }]);
	});

	it('should ignore an entry with no caption or no criteria and keep the rest', () => {
		const base = {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ criteria: 'file.hasTag("nameless")' },
				{ caption: 'No criteria' },
				{ caption: '  ', criteria: 'file.hasTag("blank")' },
				{ caption: 'Empty criteria', criteria: null },
				'not a definition',
				null,
				{ caption: 'High', criteria: 'priority == "high"' },
			],
		};

		expect(readDefinitions(base)).toEqual([
			{ caption: 'Project', criteria: 'file.hasTag("project")' },
			{ caption: 'High', criteria: 'priority == "high"' },
		]);
	});

	it('should return criteria written as a group of conditions as that group', () => {
		const either = { or: ['file.hasTag("project")', { and: ['priority == "high"', 'status != "done"'] }] };
		const base = { quickFilters: [{ caption: 'Either', criteria: either }] };

		expect(readDefinitions(base)).toEqual([{ caption: 'Either', criteria: either }]);
	});

	it('should ignore an entry whose criteria are neither text nor a group with something in it', () => {
		const base = {
			quickFilters: [
				{ caption: 'Empty group', criteria: {} },
				{ caption: 'A list', criteria: ['file.hasTag("project")'] },
				{ caption: 'A number', criteria: 7 },
				{ caption: 'Yes', criteria: true },
			],
		};

		expect(readDefinitions(base)).toEqual([]);
	});

	it('should return none for a base that defines no quick filters', () => {
		expect(readDefinitions({ views: [{ type: 'table', name: 'Everything' }] })).toEqual([]);
		expect(readDefinitions({ quickFilters: 'not a list' })).toEqual([]);
		// An empty file parses to nothing at all.
		expect(readDefinitions(null)).toEqual([]);
	});
});

describe('reading the quick filters a view of a base offers', () => {
	const project = { caption: 'Project', criteria: 'file.hasTag("project")' };
	const high = { caption: 'High', criteria: 'priority == "high"' };
	const base = {
		quickFilters: [project, high],
		views: [
			{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'High', pinned: true }, { caption: 'Project', pinned: false }] },
			{ type: 'table', name: 'Urgent', quickFilters: [{ caption: 'High', pinned: true }] },
			{ type: 'table', name: 'Plain' },
		],
	};

	it('should return the definitions of the quick filters the view offers, in the order the view lists them, each with whether the view pins it', () => {
		expect(readOffered(base, 'Everything')).toEqual([
			{ ...high, pinned: true },
			{ ...project, pinned: false },
		]);
		expect(readOffered(base, 'Urgent')).toEqual([{ ...high, pinned: true }]);
	});

	it('should take a quick filter as pinned only when the choice of the view says so in so many words', () => {
		const choices = [
			{ caption: 'Project', pinned: true },
			{ caption: 'Project', pinned: false },
			{ caption: 'Project' },
			{ caption: 'Project', pinned: 'true' },
			{ caption: 'Project', pinned: 1 },
			{ caption: 'Project', pinned: null },
		];
		const handWritten = { quickFilters: [project], views: [{ type: 'table', name: 'Everything', quickFilters: choices }] };

		expect(readOffered(handWritten, 'Everything').map(({ pinned }) => pinned)).toEqual([true, false, false, false, false, false]);
	});

	it('should leave out a quick filter the view offers but the base does not define', () => {
		const offersUndefined = {
			quickFilters: [project],
			views: [{ type: 'table', name: 'Everything', quickFilters: [{ caption: 'Gone', pinned: true }, { caption: 'Project', pinned: true }] }],
		};

		expect(readOffered(offersUndefined, 'Everything')).toEqual([{ ...project, pinned: true }]);
	});

	it('should return none for a view that offers none, and for a view the base does not have', () => {
		expect(readOffered(base, 'Plain')).toEqual([]);
		expect(readOffered(base, 'No such view')).toEqual([]);
		expect(readOffered({ quickFilters: [project] }, 'Everything')).toEqual([]);
		expect(readOffered(null, 'Everything')).toEqual([]);
	});
});

describe('reading the filter a view of a base has of its own', () => {
	const base = {
		filters: 'file.ext == "md"',
		views: [
			{ type: 'table', name: 'Projects', filters: { and: ['file.hasTag("project")'] } },
			{ type: 'table', name: 'Urgent', filters: 'priority == "high"' },
			{ type: 'table', name: 'Plain' },
		],
	};

	it('should return the filter as the entry of the view holds it, and not the filter of the base', () => {
		expect(readViewFilter(base, 'Projects')).toEqual({ and: ['file.hasTag("project")'] });
		expect(readViewFilter(base, 'Urgent')).toEqual('priority == "high"');
	});

	it('should return nothing for a view that has no filter of its own, and for a view the base does not have', () => {
		expect(readViewFilter(base, 'Plain')).toBeUndefined();
		expect(readViewFilter(base, 'No such view')).toBeUndefined();
		expect(readViewFilter(null, 'Projects')).toBeUndefined();
	});
});

describe('writing a filter on one line, for whoever is to choose between filters', () => {
	it('should give one expression as it is, without the blanks around it and with any run of blanks or lines as one blank', () => {
		expect(filterOnOneLine('file.hasTag("project")')).toBe('file.hasTag("project")');
		expect(filterOnOneLine('  priority ==\n\t"high"  ')).toBe('priority == "high"');
	});

	it('should join the conditions of a group with the word of the group, and put a group inside a group in brackets', () => {
		expect(filterOnOneLine({ and: ['a', 'b'] })).toBe('a and b');
		expect(filterOnOneLine({ or: ['a', 'b', 'c'] })).toBe('a or b or c');
		expect(filterOnOneLine({ and: ['a', { or: ['b', 'c'] }] })).toBe('a and (b or c)');
		expect(filterOnOneLine({ or: [{ and: ['a', 'b'] }] })).toBe('a and b');
	});

	it('should preserve grouping when negating a single nested condition', () => {
		expect(filterOnOneLine({ not: [{ and: ['A', 'B'] }] })).toBe('not (A and B)');
		expect(filterOnOneLine({ and: ['A', { not: ['B', 'C'] }] })).toBe('A and (not (B or C))');
	});

	it('should say of a group that none of its conditions may be met', () => {
		expect(filterOnOneLine({ not: ['a'] })).toBe('not a');
		expect(filterOnOneLine({ not: ['a', 'b'] })).toBe('not (a or b)');
		expect(filterOnOneLine({ and: ['a', { not: ['b'] }] })).toBe('a and (not b)');
	});

	it('should write what it cannot read as a filter the way its file would, on one line', () => {
		expect(filterOnOneLine({ and: ['a', 7] })).toBe('a and 7');
		expect(filterOnOneLine({ and: ['a'], or: ['b', 'c'] })).toBe('{"and":["a"],"or":["b","c"]}');
	});
});

describe('counting the views of a base that offer a quick filter', () => {
	it('should count each view that makes a choice of it, pinned or not, by the caption the base spells it with', () => {
		const base = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [
				{ name: 'Everything', quickFilters: [{ caption: 'High' }, { caption: 'Project', pinned: true }] },
				{ name: 'Mine', quickFilters: [{ caption: 'Project' }] },
				{ name: 'Others', quickFilters: [{ caption: 'project' }, 'Project'] },
				{ name: 'Bare' },
				'not a view',
			],
		};

		expect(countViewsOffering(base, 'Project')).toBe(2);
		expect(countViewsOffering(base, 'Client')).toBe(0);
		expect(countViewsOffering({ quickFilters: [] }, 'Project')).toBe(0);
		expect(countViewsOffering(null, 'Project')).toBe(0);
	});
});

describe('the quick filters a base defines that a view of it does not offer', () => {
	it('should match repeated choices by exact spelling and preserve the remaining definitions', () => {
		const quickFilters = ['Été', 'été', 'Ete', 'été'].map(caption => ({ caption, criteria: 'true' }));
		const choice = { caption: 'Été' };
		const base = { quickFilters, views: [{ name: 'All', quickFilters: [choice, choice, null] }] };
		expect(readNotOffered(base, 'All')).toEqual(quickFilters.slice(1));
		expect(readNotOffered(base, 'Missing')).toEqual(quickFilters);
	});

	it('should be every quick filter the base defines that the view makes no choice of, in the order the base defines them', () => {
		const base = {
			quickFilters: [
				{ caption: 'Project', criteria: 'file.hasTag("project")' },
				{ caption: 'High', criteria: 'priority == "high"' },
				{ caption: 'Client', criteria: 'file.hasTag("client")' },
				{ caption: 'No criteria' },
			],
			views: [
				{ name: 'Everything', quickFilters: [{ caption: 'High', pinned: true }, { caption: 'Gone' }] },
				{ name: 'Bare' },
			],
		};

		expect(readNotOffered(base, 'Everything').map(({ caption }) => caption)).toEqual(['Project', 'Client']);
		expect(readNotOffered(base, 'Bare').map(({ caption }) => caption)).toEqual(['Project', 'High', 'Client']);
		expect(readNotOffered({ views: [{ name: 'Bare' }] }, 'Bare')).toEqual([]);
	});
});
