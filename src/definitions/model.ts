/** A quick filter as a base defines it. */
export interface QuickFilterDefinition {
	/** The name the quick filter is shown and switched by. */
	caption: string;
	/** What a note must meet, in Bases' own filter language. */
	criteria: string;
}
