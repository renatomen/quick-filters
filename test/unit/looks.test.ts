import { describe, expect, it } from 'vitest';
import { looksOf, type Look } from '../../src/ui/looks';

/** How quick filters are drawn, as a plain object, to compare. */
const drawn = (looks: ReadonlyMap<string, Look>): Record<string, Look> => Object.fromEntries(looks);

describe('how the quick filters of a view are drawn', () => {
	const nothingDrawnYet = new Map<string, Look>();

	it('should draw one that is not switched on as off, however the view stands', () => {
		expect(drawn(looksOf(nothingDrawnYet, ['Project'], [], 'pending'))).toEqual({ Project: 'off' });
		expect(drawn(looksOf(nothingDrawnYet, ['Project'], [], 'available'))).toEqual({ Project: 'off' });
	});

	it('should draw one that is switched on as applying while the view is pending', () => {
		expect(drawn(looksOf(nothingDrawnYet, ['Project', 'High'], ['High'], 'pending'))).toEqual({ Project: 'off', High: 'applying' });
	});

	it('should draw every one that is switched on as on once the view is available', () => {
		const pending = looksOf(nothingDrawnYet, ['Project', 'High', 'Low'], ['High', 'Project'], 'pending');

		expect(drawn(looksOf(pending, ['Project', 'High', 'Low'], ['High', 'Project'], 'available'))).toEqual({
			Project: 'on',
			High: 'on',
			Low: 'off',
		});
	});

	it('should go on drawing one as on while the view is pending again, and only the one switched on since as applying', () => {
		const narrowed = looksOf(nothingDrawnYet, ['Project', 'High'], ['Project'], 'available');

		expect(drawn(looksOf(narrowed, ['Project', 'High'], ['Project', 'High'], 'pending'))).toEqual({ Project: 'on', High: 'applying' });
	});

	it('should draw one that is switched off as off at once', () => {
		const narrowed = looksOf(nothingDrawnYet, ['Project', 'High'], ['Project', 'High'], 'available');

		expect(drawn(looksOf(narrowed, ['Project', 'High'], ['High'], 'pending'))).toEqual({ Project: 'off', High: 'on' });
	});

	it('should draw every one as disabled, and none as on, once the view is unavailable', () => {
		const narrowed = looksOf(nothingDrawnYet, ['Project', 'High'], ['Project'], 'available');

		expect(drawn(looksOf(narrowed, ['Project', 'High'], ['Project'], 'unavailable'))).toEqual({ Project: 'disabled', High: 'disabled' });
	});

	it('should go on drawing every one as disabled while a view that was unavailable is pending', () => {
		const unavailable = looksOf(nothingDrawnYet, ['Project', 'High'], ['Project'], 'unavailable');

		expect(drawn(looksOf(unavailable, ['Project', 'High'], ['Project'], 'pending'))).toEqual({ Project: 'disabled', High: 'disabled' });
	});

	it('should draw them as they are switched again once a view that was unavailable is available', () => {
		const unavailable = looksOf(nothingDrawnYet, ['Project', 'High'], ['Project'], 'unavailable');

		expect(drawn(looksOf(unavailable, ['Project', 'High'], ['Project'], 'available'))).toEqual({ Project: 'on', High: 'off' });
	});

	it('should draw one Bases cannot understand as invalid, switched on or not, however the view stands while it can be narrowed', () => {
		for (const state of ['pending', 'available'] as const) {
			expect(drawn(looksOf(nothingDrawnYet, ['Project', 'Broken', 'Other'], ['Project', 'Other'], state, ['Broken', 'Other']))).toEqual({
				Project: state === 'available' ? 'on' : 'applying',
				Broken: 'invalid',
				Other: 'invalid',
			});
		}
	});

	it('should draw one Bases cannot understand as disabled, as every other, once the view is unavailable', () => {
		expect(drawn(looksOf(nothingDrawnYet, ['Project', 'Broken'], ['Project'], 'unavailable', ['Broken']))).toEqual({ Project: 'disabled', Broken: 'disabled' });
	});

	it('should draw the quick filters the view offers and no other', () => {
		expect(drawn(looksOf(nothingDrawnYet, ['Project'], ['Project', 'Gone'], 'available'))).toEqual({ Project: 'on' });
	});
});
