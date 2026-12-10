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
});
