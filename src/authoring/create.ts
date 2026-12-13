import { withQuickFilterCreated, withQuickFilterRevised, type Availability, type Changed } from '../definitions/changes';
import type { Criteria, QuickFilterDefinition } from '../definitions/model';
import { changeInMemory, type BaseToChange } from './change';

export interface DraftDetails {
	criteria: Criteria;
	description: string;
	availability: Availability;
}

const problems = {
	'no-caption': 'Give the quick filter a name.',
	'no-filter': 'Complete a condition before saving the quick filter.',
	'filter-changed': 'This quick filter changed. Reopen it or save as a new filter.',
	'views-changed': 'The views changed or could not be identified. Reopen the editor to review them.',
	unchanged: null,
	'caption-taken': 'This name is already in use. Choose another name.',
	'view-gone': 'The original view could not be identified. Reopen the editor from the intended view.',
	'not-a-list': 'Check the quick filter lists in this base before saving.',
	'not-open': 'This base is no longer open.',
	'not-saved': 'Could not confirm the save. Check the base before trying again.',
};

export function createQuickFilter(target: BaseToChange, view: string, caption: string, { criteria, description, availability }: DraftDetails): Promise<string | null> {
	return saveDraft(target, (base) => withQuickFilterCreated(base, { view, caption, criteria, description }, availability));
}

export function reviseQuickFilter(target: BaseToChange, original: QuickFilterDefinition, views: string[], { criteria, description, availability }: DraftDetails): Promise<string | null> {
	return saveDraft(target, (base) => withQuickFilterRevised(base, { original, views, criteria, description }, availability));
}

/** An unchanged draft closes without a write. Otherwise wait for confirmation from Bases. */
async function saveDraft(target: BaseToChange, change: (base: unknown) => Changed | { refused: keyof typeof problems }): Promise<string | null> {
	try {
		const result = await changeInMemory(target, change);
		return 'refused' in result ? problems[result.refused] : null;
	} catch {
		// Live places may already reflect the change when writing or reading it back fails.
		return problems['not-saved'];
	}
}
