import { describe, expect, it } from 'vitest';
import { readDefinitions } from '../../src/definitions/reader';

describe('reading the quick filters a base defines', () => {
	it('should return the caption and criteria of a well-formed definition', () => {
		const base = {
			quickFilters: [{ caption: 'Project', criteria: 'file.hasTag("project")' }],
			views: [{ type: 'table', name: 'Everything' }],
		};

		expect(readDefinitions(base)).toEqual([{ caption: 'Project', criteria: 'file.hasTag("project")' }]);
	});
});
