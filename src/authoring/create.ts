import { withQuickFilterCreated } from '../definitions/changes';
import type { Criteria } from '../definitions/model';
import { changeInMemory, type BaseToChange } from './change';

const problems = {
	'no-caption': 'Give the quick filter a name.',
	'no-filter': 'Complete a condition before creating the quick filter.',
	'caption-taken': 'This name is already in use. Choose another name.',
	'view-gone': 'The original view could not be identified. Reopen the editor from the intended view.',
	'not-a-list': 'Check the quick filter lists in this base before creating a filter.',
	'not-open': 'This base is no longer open.',
	'not-saved': 'Could not confirm the save. Check the base before trying again.',
};

/** Return a message for the open draft unless Bases confirmed the save. */
export async function createQuickFilter(target: BaseToChange, view: string, caption: string, criteria: Criteria): Promise<string | null> {
	try {
		const result = await changeInMemory(target, (base) => withQuickFilterCreated(base, { view, caption, criteria }));
		return 'refused' in result ? problems[result.refused] : null;
	} catch {
		// Live places may already reflect the change when writing or reading it back fails.
		return problems['not-saved'];
	}
}
