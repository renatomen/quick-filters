import { describe, expect, it } from 'vitest';
import { textOfWrittenBase, writtenBasesAbove } from '../../src/bases/written-blocks';

const note = [
	'Before the bases.',
	'',
	'```base',
	'views:',
	'  - type: table',
	'    name: First',
	'```',
	'',
	'```js',
	'const notABase = true;',
	'```',
	'',
	'~~~~base',
	'views:',
	'\t- type: table',
	'\t  name: Second',
	'~~~~',
	'After them.',
].join('\n');

describe('which of the bases written in a note a base is', () => {
	it('should count the bases that open above a line, and no other code block', () => {
		expect(writtenBasesAbove(note, 2)).toBe(0);
		expect(writtenBasesAbove(note, 12)).toBe(1);
		expect(writtenBasesAbove(note, 20)).toBe(2);
	});
});

describe('what the block of a base written in a note holds', () => {
	it('should be the lines between its fences, for each base by its place among them', () => {
		expect(textOfWrittenBase(note, 0)).toBe('views:\n  - type: table\n    name: First');
	});

	it('should read leading tabs as four spaces each, as Bases does, and close at a fence of its own mark', () => {
		expect(textOfWrittenBase(note, 1)).toBe('views:\n    - type: table\n      name: Second');
	});

	it('should be read the same from a note whose lines end with a carriage return', () => {
		expect(textOfWrittenBase(note.replaceAll('\n', '\r\n'), 0)).toBe('views:\n  - type: table\n    name: First');
	});

	it('should be read without what puts it in a quote', () => {
		const quoted = ['> ```base', '> views:', '>   - type: table', '>     name: Quoted', '> ```'].join('\n');

		expect(textOfWrittenBase(quoted, 0)).toBe('views:\n  - type: table\n    name: Quoted');
	});

	it('should keep the numbered item indentation and require a matching fence at least as long', () => {
		const numbered = ['12) ~~~~base', '    views:', '      ~~~', '    ~~~~~'].join('\n');

		expect(writtenBasesAbove(numbered, 4)).toBe(1);
		expect(textOfWrittenBase(numbered, 0)).toBe('views:\n  ~~~');
	});

	it('should be nothing for a base the note does not have, or one whose block is not closed', () => {
		expect(textOfWrittenBase(note, 2)).toBeNull();
		expect(textOfWrittenBase('```base\nviews: []\n', 0)).toBeNull();
	});
});
