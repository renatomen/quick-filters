import { Notice } from 'obsidian';
import { captionOfAnother, withQuickFilterRenamed } from '../definitions/writer';
import { askCaption } from '../ui/prompts';
import { change, read, WHY_NOT_CHANGED, type BaseToChange } from './change';
import { NO_CAPTION } from './save-as-quick-filter';

/** What the action that renames a quick filter is called, in the actions of its row. */
export const RENAME = 'Rename';

/** What is said when renaming changed nothing, for each reason the file of the base was left as it is. */
const NOT_RENAMED = {
	'no-caption': `Nothing was renamed: ${NO_CAPTION.toLowerCase()}`,
	'not-defined': 'Nothing was renamed: the base no longer defines this quick filter.',
	'same-caption': 'Nothing was renamed: the quick filter has this caption already.',
	'caption-taken': 'Nothing was renamed: the base has another quick filter with this caption.',
	unreadable: `Nothing was renamed: ${WHY_NOT_CHANGED.unreadable}`,
	unsaved: `Nothing was renamed: ${WHY_NOT_CHANGED.unsaved}`,
};

/** A quick filter as it was renamed: the caption the file of its base knew it by, and the one it knows it by now. */
export interface RenamedTo {
	from: string;
	to: string;
}

/**
 * Renames a quick filter of a base: asks for the caption, with the present one filled in, and has
 * the file of the base written, once, with the quick filter under the new caption where the base
 * defines it and in every view that offers it.
 *
 * No caption, and the caption of another quick filter of the base, whatever its capitals, are
 * refused as they are typed, with why said under the box; its own caption with other capitals is
 * taken. The writer refuses them again in the file it writes.
 *
 * Answers with the two captions; with nothing when the caption was not given, or the base could
 * not be changed so, which is said in a notice.
 */
export async function renameQuickFilter(base: BaseToChange, caption: string): Promise<RenamedTo | null> {
	// What is said about a caption is said of what the file holds once Bases has written what its own editor changed.
	const held = await read(base);
	if ('refused' in held) {
		new Notice(NOT_RENAMED[held.refused]);
		return null;
	}
	const to = await askCaption(
		base.app,
		'Rename quick filter',
		(typed) => {
			if (typed.trim() === '') {
				return { words: NO_CAPTION, refuses: true };
			}
			const other = captionOfAnother(held.base, caption, typed);
			return other === undefined ? null : { words: `This base has another quick filter "${other}".`, refuses: true };
		},
		caption,
	);
	if (to === null) {
		return null;
	}
	const outcome = await change(base, (held) => withQuickFilterRenamed(held, { caption, to }));
	if ('refused' in outcome) {
		new Notice(NOT_RENAMED[outcome.refused]);
		return null;
	}
	return { from: outcome.from, to: outcome.to };
}
