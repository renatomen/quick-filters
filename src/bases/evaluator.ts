import type { Criteria } from '../definitions/model';
import type { BasesEntry, BasesFilter, BasesQuery, BasesQueryClass } from './internals';

/** Judges one entry of a base: whether its file meets some criteria. */
export type EntryTest = (entry: BasesEntry) => boolean;

/**
 * Turns criteria written in Bases' filter language, one expression or a group of conditions, into
 * a test, with Bases' own parser and evaluator. The test sees the formulas of the base and the
 * current file through the entry it is given, so it needs nothing else from the base it was read for.
 */
export function readCriteria(query: BasesQuery, criteria: Criteria): EntryTest {
	const { filters } = parse(query, criteria);
	return (entry) => filters.test(entry);
}

/** What a view says when Bases cannot read the criteria of a quick filter. */
const CANNOT_READ = 'Bases cannot read its criteria.';

/**
 * Why Bases cannot understand criteria, in words, or nothing when it can: it is asked with the
 * same parser that turns them into a test, as narrowing would use them.
 */
export function whyInvalid(query: BasesQuery, criteria: Criteria): string | null {
	return parse(query, criteria).filters.hasError() ? CANNOT_READ : null;
}

/** Criteria read by Bases' own parser, which a parsed base reaches as its class. */
function parse(query: BasesQuery, criteria: Criteria): { filters: BasesFilter } {
	return (query.constructor as unknown as BasesQueryClass).parse({ filters: criteria });
}
