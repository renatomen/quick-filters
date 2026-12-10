import { Notice, parseYaml, stringifyYaml, type App, type TFile } from 'obsidian';
import { readViewFilter } from '../definitions/reader';
import { saveFilter, type Refusal } from '../definitions/writer';
import { askCaption } from '../ui/prompts';

/** What the action is called, in the menu of a view and on the dialog that asks for the caption. */
export const SAVE_FILTER = 'Save filter as quick filter';

/** What the dialog says of a caption with nothing in it. */
const NO_CAPTION = 'A quick filter needs a caption.';

/** What is said when nothing was saved, for each reason the file of the base was left as it is. */
const REFUSALS: Record<Refusal, string> = {
	'no-caption': 'Nothing was saved: a quick filter needs a caption.',
	'view-gone': 'Nothing was saved: the base no longer has this view.',
	'no-filter': 'Nothing was saved: this view has no filter of its own.',
	'filter-changed': 'Nothing was saved: the filter of this view has changed. Try again.',
	'caption-taken': 'Nothing was saved: the base already has a quick filter with this caption.',
	'not-a-list': 'Nothing was saved: the quick filters in the file of this base are not written as a list.',
	unreadable: 'Nothing was saved: the file of this base cannot be read.',
};

/**
 * Saves the filter a view of a base has of its own as a quick filter: reads the filter from the
 * file of the base, asks for a caption, and has the file written, once. What is saved is what the
 * file holds for the view, not what the view shows, which quick filters may be narrowing.
 *
 * Answers with the caption the file then knows the quick filter by; with nothing when nothing was
 * saved, because the dialog was dismissed, or because the base is no longer as it was read. Then
 * the file is as it was, and why is said in a notice.
 */
export async function saveFilterAsQuickFilter(app: App, baseFile: TFile, viewName: string): Promise<string | null> {
	const yaml = { parse: (text: string): unknown => parseYaml(text), stringify: (value: unknown): string => stringifyYaml(value) };
	let filter: unknown;
	try {
		filter = readViewFilter(yaml.parse(await app.vault.cachedRead(baseFile)), viewName);
	} catch {
		new Notice(REFUSALS.unreadable);
		return null;
	}
	const caption = await askCaption(app, SAVE_FILTER, (typed) => (typed.trim() === '' ? NO_CAPTION : null));
	if (caption === null) {
		return null;
	}
	const outcome = await saveFilter(app.vault, yaml, baseFile, { view: viewName, caption, filter });
	if ('refused' in outcome) {
		new Notice(REFUSALS[outcome.refused]);
		return null;
	}
	return outcome.caption;
}
