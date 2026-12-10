import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { obsidian } from '../drivers';
import type { NoteMode, Place } from '../drivers/obsidian-driver';
import { eventually } from './eventually';

function at(place: Place, description: string) {
	return {
		/** No view of a base is live at the place, on screen or hidden. */
		async shouldHaveNoLiveView(): Promise<void> {
			await eventually(async () => {
				const live = (await obsidian.liveViews()).filter((candidate) => isDeepStrictEqual(candidate.place, place));
				assert.deepEqual(live, [], `${description} has a live view`);
			});
		},

		/**
		 * Exactly one view of a base is live and on screen at the place, and it is the named view.
		 * For a place in a note, the note is shown in the given mode.
		 */
		async shouldHaveLiveView(view: string, noteMode?: NoteMode): Promise<void> {
			await eventually(async () => {
				const live = (await obsidian.liveViews())
					.filter((candidate) => candidate.onScreen && candidate.noteMode === noteMode && isDeepStrictEqual(candidate.place, place))
					.map((candidate) => candidate.view);
				assert.deepEqual(live, [view], `${description} does not have the expected live view on screen`);
			});
		},
	};
}

/** The places a base can be shown at. */
export const places = {
	/** Restores the open tabs as Obsidian does when it starts: a tab that is not in front waits until it is shown. */
	async restoreTabsAsAtStartup(): Promise<void> {
		await obsidian.restoreTabs();
	},

	tab(base: string) {
		return {
			...at({ base }, `The tab of the base "${base}"`),

			async bringToFront(): Promise<void> {
				await obsidian.showTabOf(base);
			},
		};
	},

	embed(base: string, { in: note }: { in: string }) {
		return at({ note, base }, `The base "${base}" embedded in the note "${note}"`);
	},

	/** A base written in a note, by its position among the bases written there, counted from 1. */
	writtenBase(position: number, { in: note }: { in: string }) {
		return at({ note, writtenBase: position }, `Base ${position} written in the note "${note}"`);
	},
};
