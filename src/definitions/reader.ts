import type { QuickFilterDefinition } from './model';

/**
 * Both readers take what a base file holds once parsed. A base may be written by hand,
 * so nothing about its shape is taken for granted: what cannot be read is left out.
 */

/** The quick filters a base defines: its top-level `quickFilters` list, without the entries that have no caption or no criteria. */
export function readDefinitions(base: unknown): QuickFilterDefinition[] {
	const definitions: QuickFilterDefinition[] = [];
	for (const entry of listAt(base, 'quickFilters')) {
		const { caption, criteria } = mapOf(entry);
		if (isText(caption) && isText(criteria)) {
			definitions.push({ caption, criteria });
		}
	}
	return definitions;
}

/**
 * The quick filters a view of a base offers, in the order the view lists them: the `quickFilters`
 * list inside the view's own entry names them by caption. A caption the base does not define is left out.
 */
export function readOffered(base: unknown, viewName: string): QuickFilterDefinition[] {
	const definitions = readDefinitions(base);
	const view = listAt(base, 'views').find((entry) => mapOf(entry).name === viewName);
	const offered: QuickFilterDefinition[] = [];
	for (const entry of listAt(view, 'quickFilters')) {
		const definition = definitions.find(({ caption }) => caption === mapOf(entry).caption);
		if (definition) {
			offered.push(definition);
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

/** Whether a value read from a file is text with something in it. */
function isText(value: unknown): value is string {
	return typeof value === 'string' && value.trim() !== '';
}
