/**
 * What a note must meet, in Bases' own filter language, as a base file writes a filter: one
 * expression, as text, or a group, a map that names how its conditions go together (`and`, `or`,
 * `not`) and lists them. What a group holds is Bases' to read.
 */
export type Criteria = string | Record<string, unknown>;

/** A quick filter as a base defines it. */
export interface QuickFilterDefinition {
	/** The name the quick filter is shown and switched by. */
	caption: string;
	/** Optional shared explanation shown on a card. */
	description?: string;
	/** What a note must meet. */
	criteria: Criteria;
}

/** A quick filter as a view of a base offers it. */
export interface OfferedQuickFilter extends QuickFilterDefinition {
	/** Whether the view keeps a toggle for it at hand. One that is not pinned is offered all the same. */
	pinned: boolean;
}
