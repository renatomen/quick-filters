/** A quick filter as a base defines it. */
export interface QuickFilterDefinition {
	/** The name the quick filter is shown and switched by. */
	caption: string;
	/** What a note must meet, in Bases' own filter language. */
	criteria: string;
}

/** A quick filter as a view of a base offers it. */
export interface OfferedQuickFilter extends QuickFilterDefinition {
	/** Whether the view keeps a toggle for it at hand. One that is not pinned is offered all the same. */
	pinned: boolean;
}
