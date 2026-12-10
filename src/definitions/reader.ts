import type { QuickFilterDefinition } from './model';

/**
 * The quick filters a base defines, read from what its file holds once parsed.
 * A base may be written by hand, so an entry with no caption or no criteria is left out.
 */
export function readDefinitions(base: { quickFilters: unknown[] }): QuickFilterDefinition[] {
	const definitions: QuickFilterDefinition[] = [];
	for (const entry of base.quickFilters) {
		const { caption, criteria } = (entry ?? {}) as Partial<Record<keyof QuickFilterDefinition, unknown>>;
		if (isText(caption) && isText(criteria)) {
			definitions.push({ caption, criteria });
		}
	}
	return definitions;
}

/** Whether a value read from a file is text with something in it. */
function isText(value: unknown): value is string {
	return typeof value === 'string' && value.trim() !== '';
}
