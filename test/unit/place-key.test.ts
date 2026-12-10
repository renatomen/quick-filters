import { describe, expect, it } from 'vitest';
import { placeKey, placeOf, type Place } from '../../src/state/place-key';

describe('the key a place is kept under', () => {
	const inATab: Place = { kind: 'tab', base: 'Work/Projects.base' };
	const embedded: Place = { kind: 'embed', note: 'Home.md', base: 'Work/Projects.base' };
	const written: Place = { kind: 'written', note: 'Home.md', block: 0 };

	it('should differ for a base in a tab, the same base embedded in a note, and a base written in that note', () => {
		const keys = [inATab, embedded, written].map(placeKey);

		expect(new Set(keys).size).toBe(3);
	});

	it('should be the same for the same place, however often it is on screen', () => {
		expect(placeKey({ kind: 'tab', base: 'Work/Projects.base' })).toBe(placeKey(inATab));
		expect(placeKey({ kind: 'embed', note: 'Home.md', base: 'Work/Projects.base' })).toBe(placeKey(embedded));
		expect(placeKey({ kind: 'written', note: 'Home.md', block: 0 })).toBe(placeKey(written));
	});

	it('should differ for the same base embedded in another note, and for another base written in the same note', () => {
		expect(placeKey({ kind: 'embed', note: 'Away.md', base: 'Work/Projects.base' })).not.toBe(placeKey(embedded));
		expect(placeKey({ kind: 'written', note: 'Home.md', block: 1 })).not.toBe(placeKey(written));
	});

	it('should differ for two places whose paths, put one after the other, read the same', () => {
		const one: Place = { kind: 'embed', note: 'a","b', base: 'c' };
		const other: Place = { kind: 'embed', note: 'a', base: 'b","c' };

		expect(placeKey(one)).not.toBe(placeKey(other));
	});

	it('should be read back as the place it stands for', () => {
		for (const place of [inATab, embedded, written]) {
			expect(placeOf(placeKey(place))).toEqual(place);
		}
	});

	it('should not be read as a place when it is some other text', () => {
		for (const text of ['', 'Work/Projects.base', '{}', '[]', '["tab"]', '["tab",7]', '["embed","Home.md"]', '["written","Home.md","0"]', '["card","Home.md"]']) {
			expect(placeOf(text)).toBeNull();
		}
	});
});
