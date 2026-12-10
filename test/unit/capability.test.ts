import { describe, expect, it } from 'vitest';
import { takesStep } from '../../src/bases/capability';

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
