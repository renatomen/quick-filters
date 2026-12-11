import { describe, expect, it } from 'vitest';
import { placeOfMove, withKeptOut } from '../../src/bases/board';

const same = (one: string, other: string): boolean => one === other;

describe('the columns of a narrowed board, with the groups narrowing kept out put back', () => {
	it('should put each group kept out back where it stands among all the groups', () => {
		expect(withKeptOut(['doing', 'todo'], ['none', 'doing', 'done', 'todo', 'waiting'], same)).toEqual(['none', 'doing', 'done', 'todo', 'waiting']);
	});

	it('should put back every group when none is shown, as after the one column shown was hidden', () => {
		expect(withKeptOut([], ['doing', 'done', 'todo'], same)).toEqual(['doing', 'done', 'todo']);
	});

	it('should leave the shown columns in their order and put a group kept out after the one before it', () => {
		expect(withKeptOut(['todo', 'doing'], ['doing', 'done', 'todo'], same)).toEqual(['todo', 'doing', 'done']);
	});

	it('should keep a shown column that is not among all the groups where it is', () => {
		expect(withKeptOut(['old', 'todo'], ['done', 'todo'], same)).toEqual(['done', 'old', 'todo']);
	});
});

describe('where a column moved among the shown columns of a narrowed board lands among all its columns', () => {
	const every = ['doing', 'done', 'todo', 'waiting'];
	const shown = ['doing', 'todo'];

	it('should land in front of the shown column it is then followed by', () => {
		// "todo" moved to the front of what is shown: in front of "doing".
		expect(placeOfMove(every, shown, 'todo', 0, same)).toBe(0);
	});

	it('should land right after the shown column it then follows when it ends last of the shown', () => {
		// "doing" moved after "todo": the groups kept out keep their places.
		expect(placeOfMove(every, shown, 'doing', 1, same)).toBe(2);
	});

	it('should tell no place for a move that is not one among the shown columns', () => {
		expect(placeOfMove(every, shown, 'done', 0, same)).toBeNull();
		expect(placeOfMove(every, shown, 'todo', 2, same)).toBeNull();
	});
});
