import type { Criteria, OfferedQuickFilter, QuickFilterDefinition } from './model';

/**
 * The readers take what a base file holds once parsed. A base may be written by hand,
 * so nothing about its shape is taken for granted: what cannot be read is left out.
 */

/** The quick filters a base defines: its top-level `quickFilters` list, without the entries that have no caption or no criteria. */
export function readDefinitions(base: unknown): QuickFilterDefinition[] {
	const definitions: QuickFilterDefinition[] = [];
	for (const entry of listAt(base, 'quickFilters')) {
		const { caption, criteria } = mapOf(entry);
		if (isText(caption) && isCriteria(criteria)) {
			definitions.push({ caption, criteria });
		}
	}
	return definitions;
}

/**
 * The quick filters a view of a base offers, in the order the view lists them: the `quickFilters`
 * list inside the view's own entry names them by caption. A caption the base does not define is left out.
 * A quick filter is pinned when its entry there says `pinned: true`, and not pinned otherwise.
 */
export function readOffered(base: unknown, viewName: string): OfferedQuickFilter[] {
	const definitions = readDefinitions(base);
	const view = listAt(base, 'views').find((entry) => mapOf(entry).name === viewName);
	const offered: OfferedQuickFilter[] = [];
	for (const entry of listAt(view, 'quickFilters')) {
		const { caption, pinned } = mapOf(entry);
		const definition = definitions.find((candidate) => candidate.caption === caption);
		if (definition) {
			offered.push({ ...definition, pinned: pinned === true });
		}
	}
	return offered;
}

/** The quick filters a base defines that a view of it does not offer, in the order the base defines them: what can be added to the view. */
export function readNotOffered(base: unknown, viewName: string): QuickFilterDefinition[] {
	const offered = readOffered(base, viewName).map(({ caption }) => caption);
	return readDefinitions(base).filter(({ caption }) => !offered.includes(caption));
}

/**
 * How many views of a base offer a quick filter: the views that make a choice of it by the
 * caption the base spells it with, pinned or not.
 */
export function countViewsOffering(base: unknown, caption: string): number {
	return listAt(base, 'views').filter((view) => listAt(view, 'quickFilters').some((choice) => mapOf(choice).caption === caption)).length;
}

/** Whether a base has a view by a name: an entry of its `views` list whose name it is. */
export function holdsView(base: unknown, viewName: string): boolean {
	return listAt(base, 'views').some((entry) => mapOf(entry).name === viewName);
}

/**
 * The filter a view of a base has of its own, as its entry holds it under `filters`: one expression
 * as text, or a group of conditions. The filter of the base, which holds for every view, is not it.
 * Nothing when the view has none, or the base has no such view.
 */
export function readViewFilter(base: unknown, viewName: string): unknown {
	return mapOf(listAt(base, 'views').find((entry) => mapOf(entry).name === viewName)).filters;
}

/** The words a group of conditions joins them with, by the key the group lists them under. */
const JOINED_WITH: Record<string, string> = { and: ' and ', or: ' or ', not: ' or ' };

/**
 * A filter written on one line, for whoever is to tell it from other filters: one expression as it
 * is, with every run of blanks and line ends as one blank; a group as its conditions joined with
 * `and` or `or`, with a group inside it in brackets, and `not` in front of the conditions of
 * which none may be met. What is not a filter Bases writes is given as its file would write it.
 */
export function filterOnOneLine(filter: unknown): string {
	return onOneLine(filter, false);
}

function onOneLine(filter: unknown, inside: boolean): string {
	if (typeof filter === 'string') {
		return filter.trim().replace(/\s+/g, ' ');
	}
	const group = mapOf(filter);
	const [key, ...others] = Object.keys(group);
	const conditions = key === undefined ? undefined : group[key];
	const joinedWith = key === undefined ? undefined : JOINED_WITH[key];
	if (others.length > 0 || joinedWith === undefined || !Array.isArray(conditions) || conditions.length === 0) {
		return JSON.stringify(filter) ?? '';
	}
	// A group of one condition says what the condition says.
	const several = conditions.length > 1;
	const joined = (conditions as unknown[]).map((condition) => onOneLine(condition, several || key === 'not')).join(joinedWith);
	const said = key === 'not' ? `not ${several ? `(${joined})` : joined}` : joined;
	return inside && (several || key === 'not') ? `(${said})` : said;
}

/** A value read from a file, as a map of keys to values; empty when it is not a map. */
function mapOf(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};
}

/** The list a map read from a file holds under a key; empty when there is no list there. */
function listAt(value: unknown, key: string): unknown[] {
	const list = mapOf(value)[key];
	return Array.isArray(list) ? (list as unknown[]) : [];
}

/** Whether a value read from a file can be criteria: an expression, as text with something in it, or a group, a map with something in it. */
function isCriteria(value: unknown): value is Criteria {
	return isText(value) || (!Array.isArray(value) && Object.keys(mapOf(value)).length > 0);
}

/** Whether a value read from a file is text with something in it. */
function isText(value: unknown): value is string {
	return typeof value === 'string' && value.trim() !== '';
}
