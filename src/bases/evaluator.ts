import type { Criteria } from '../definitions/model';
import type { BasesEntry, BasesQuery, BasesQueryClass } from './internals';

/** Judges one entry of a base: whether its file meets some criteria. */
export type EntryTest = (entry: BasesEntry) => boolean;

/**
 * Turns criteria written in Bases' filter language, one expression or a group of conditions, into
 * a test, with Bases' own parser and evaluator. The test sees the formulas of the base and the
 * current file through the entry it is given, so it needs nothing else from the base it was read for.
 */
export function readCriteria(query: BasesQuery, criteria: Criteria): EntryTest {
	const { filters } = (query.constructor as unknown as BasesQueryClass).parse({ filters: criteria });
	return (entry) => filters.test(entry);
}
