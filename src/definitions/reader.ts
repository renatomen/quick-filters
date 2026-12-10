import type { QuickFilterDefinition } from './model';

/** The quick filters a base defines, read from what its file holds once parsed. */
export function readDefinitions(base: { quickFilters: QuickFilterDefinition[] }): QuickFilterDefinition[] {
	return base.quickFilters.map(({ caption, criteria }) => ({ caption, criteria }));
}
