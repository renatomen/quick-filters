import type { Criteria, OfferedQuickFilter, QuickFilterDefinition } from './model';

/**
 * Both readers take what a base file holds once parsed. A base may be written by hand,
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
