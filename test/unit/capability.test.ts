import { describe, expect, it } from 'vitest';
import { sawNarrowed, takesStep } from '../../src/bases/capability';

/** The step some results take their entries out with right now. */
const stepOf = (results: Map<object, object>): unknown => Reflect.get(results, 'values');

describe('putting a step where the entries of a place are taken out', () => {
	const step = (): IterableIterator<object> => [].values();

	it('should tell that the step is in place when the results take it', () => {
		const results = new Map<object, object>();

		expect(takesStep(results, step)).toBe(true);
		expect(stepOf(results)).toBe(step);
	});

	it('should tell that the step is not in place when the results keep the one they have', () => {
		const results = new Map<object, object>();
		const fixed = stepOf(results);
		Object.defineProperty(results, 'values', { value: fixed, writable: false });

		expect(takesStep(results, step)).toBe(false);
		expect(stepOf(results)).toBe(fixed);
	});

	it('should tell that the step is not in place when the results take nothing new', () => {
		const results = Object.preventExtensions(new Map<object, object>());

		expect(takesStep(results, step)).toBe(false);
	});

	it('should tell that the step is not in place when the results accept it and hand out another', () => {
		const results = new Map<object, object>();
		const other = stepOf(results);
		Object.defineProperty(results, 'values', { get: () => other, set: () => undefined });

		expect(takesStep(results, step)).toBe(false);
	});
});

describe('a drawing of a view that was asked to narrow', () => {
	const alpha = { note: 'Alpha' };
	const beta = { note: 'Beta' };
	const gamma = { note: 'Gamma' };

	it('should count as narrowed when every entry drawn is one that passed', () => {
		expect(sawNarrowed(new Set([alpha, gamma]), [gamma, alpha])).toBe(true);
	});

	it('should count as narrowed when the view draws fewer entries than passed', () => {
		expect(sawNarrowed(new Set([alpha, gamma]), [alpha])).toBe(true);
	});

	it('should count as narrowed when no entry passed and none is drawn', () => {
		expect(sawNarrowed(new Set(), [])).toBe(true);
	});

	it('should not count as narrowed when an entry is drawn that did not pass', () => {
		expect(sawNarrowed(new Set([alpha]), [alpha, beta])).toBe(false);
	});

	it('should not count as narrowed when the narrowing step did not run, whatever is drawn', () => {
		expect(sawNarrowed(undefined, [alpha])).toBe(false);
		expect(sawNarrowed(undefined, [])).toBe(false);
	});
});
