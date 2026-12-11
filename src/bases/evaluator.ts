import type { Criteria } from '../definitions/model';
import type { BasesEntry, BasesFilter, BasesQuery, BasesQueryClass } from './internals';

/** Judges one entry of a base: whether its file meets some criteria. It throws for an entry Bases cannot apply them to. */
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

/** Criteria every note meets, judged before any others, as a check that Bases' evaluator works at all. */
const KNOWN_GOOD = 'file.name == file.name';

/**
 * Whether Bases' parser and evaluator work for a base: whether criteria every note meets are read,
 * and met by each of the entries given. Where they are not, because the parser is not there or what
 * it makes fails, no criteria can be judged there, and none can be said to be invalid.
 */
export function canEvaluate(query: BasesQuery, entries: readonly BasesEntry[]): boolean {
	try {
		const { filters } = parse(query, KNOWN_GOOD);
		return entries.every((entry) => filters.test(entry));
	} catch {
		return false;
	}
}

/** What a view says when Bases cannot read the criteria of a quick filter. */
const CANNOT_READ = 'Bases cannot read its criteria.';

/**
 * Why Bases cannot understand criteria, in words, or nothing when it can: it is asked with the
 * same parser that turns them into a test, as narrowing would use them, and the test is tried on
 * the entries given. A group the parser refuses is said to be refused with what Bases says. Criteria
 * Bases reads and cannot apply are only found out on an entry: a test that throws for one of them
 * is said to fail with what Bases says, and with no entries none is.
 */
export function whyInvalid(query: BasesQuery, criteria: Criteria, entries: Iterable<BasesEntry>): string | null {
	let filters: BasesFilter;
	try {
		({ filters } = parse(query, criteria));
	} catch (refusal) {
		return `Bases refuses its criteria: ${said(refusal)}`;
	}
	if (filters.hasError()) {
		return CANNOT_READ;
	}
	for (const entry of entries) {
		try {
			filters.test(entry);
		} catch (failure) {
			return `Bases cannot apply its criteria: ${said(failure)}`;
		}
	}
	return null;
}

/** Criteria read by Bases' own parser, which a parsed base reaches as its class. */
function parse(query: BasesQuery, criteria: Criteria): { filters: BasesFilter } {
	return (query.constructor as unknown as BasesQueryClass).parse({ filters: criteria });
}

/** What Bases says when it throws. */
function said(thrown: unknown): string {
	return thrown instanceof Error ? thrown.message : String(thrown);
}
