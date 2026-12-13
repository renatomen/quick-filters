import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { obsidian } from '../drivers';
import type { NoteMode, Place } from '../drivers/obsidian-driver';
import { ordered } from './collections';
import { eventually } from './eventually';
import { steadily } from './steadily';

/**
 * How long a base has to draw nothing to count as at rest. Bases draws a view a twentieth of a
 * second after it is asked to, so a base that is still being asked draws many times in this time.
 */
const REST_MS = 750;

/**
 * How long a view is watched for notes going from it after it came on screen. A remembered switch
 * narrows a view within a tenth of a second of that, so a view still whole after this time stays whole.
 */
const NARROWING_WINDOW_MS = 1000;

/**
 * The steps at a place. `which` picks one of the times the place is on screen, counted from 1 from the
 * top, where it is on screen more than once: a base embedded twice in one note is one place.
 */
function at(place: Place, description: string, which?: number) {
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

		/**
		 * The base on screen at the place is as Obsidian itself makes it: it works out and draws its
		 * notes with steps of its own alone, and shows nothing that quick filters put there.
		 */
		async shouldHoldNothingOfQuickFilters(): Promise<void> {
			await eventually(async () => {
				assert.deepEqual(await obsidian.leftOfQuickFiltersAt(place), [], `${description} still holds something of quick filters`);
			});
		},

		/** Switches a quick filter on in the view on screen at the place, with the toggle the place shows for it. */
		async switchOn(caption: string): Promise<void> {
			await obsidian.clickQuickFilterToggleAt(place, caption, which);
		},

		/** Switches a quick filter that is on off again in the view on screen at the place, with the toggle the place shows for it. */
		async switchOff(caption: string): Promise<void> {
			await obsidian.clickQuickFilterToggleAt(place, caption, which);
		},

		/**
		 * Saves the filter of the view on screen at the place as a quick filter with the caption, the way a
		 * user does: opens the actions of quick filters with their button there, chooses to save the filter
		 * of the view, the whole of it where it is asked what of it to save, types the caption and saves.
		 */
		async saveFilterAs(caption: string): Promise<void> {
			await obsidian.saveViewFilterAsQuickFilterAt(place, caption);
		},

		/**
		 * Renames a quick filter the view on screen at the place offers, the way a user does: opens the
		 * list of quick filters there, opens the actions in the row of the quick filter, chooses to rename
		 * it, types the new caption in place of the present one where the caption is asked for, and saves.
		 */
		async rename(caption: string, to: string): Promise<void> {
			await obsidian.takeActionOnQuickFilterAt(place, caption, 'rename');
			await eventually(async () => {
				const asked = await obsidian.captionAsked();
				assert.ok(asked, 'Nothing asks for the caption to rename a quick filter to');
				assert.equal(asked.holds, caption, 'What asks for the caption to rename a quick filter to does not have its present caption filled in');
			});
			await obsidian.typeCaptionAskedInPlace(to);
			await obsidian.saveCaptionAsked();
		},

		/** Pins a quick filter the view on screen at the place offers, from the actions in its row of the list of quick filters there. */
		async pin(caption: string): Promise<void> {
			await obsidian.takeActionOnQuickFilterAt(place, caption, 'pin');
		},

		/** Unpins a quick filter the view on screen at the place pins, from the actions in its row of the list of quick filters there. */
		async unpin(caption: string): Promise<void> {
			await obsidian.takeActionOnQuickFilterAt(place, caption, 'unpin');
		},

		/** Deletes a quick filter of the base on screen at the place, from the actions in its row of the list of quick filters there, and says yes when asked. */
		async delete(caption: string): Promise<void> {
			await obsidian.takeActionOnQuickFilterAt(place, caption, 'delete');
			await obsidian.answerWhether('go ahead');
		},

		/** Has the view on screen at the place offer one more quick filter its base defines, from the actions of the view there, chosen by caption. */
		async addToView(caption: string): Promise<void> {
			await obsidian.askToAddQuickFilterToViewAt(place);
			await obsidian.chooseQuickFilterToAdd(caption);
		},

		/** Has the view on screen at the place no longer offer a quick filter, from the actions in its row of the list of quick filters there. */
		async removeFromView(caption: string): Promise<void> {
			await obsidian.takeActionOnQuickFilterAt(place, caption, 'remove');
		},

		/** Opens the actions of the quick filters of the view on screen at the place, with their button there, and leaves them open. */
		async openActions(): Promise<void> {
			await obsidian.openActionsOfViewAt(place);
		},

		/** The view on screen at the place shows a toggle for each of the quick filters given, by caption, in this order, and no other. */
		async shouldShowTogglesFor(...captions: string[]): Promise<void> {
			await eventually(async () => {
				assert.deepEqual(await obsidian.togglesShownAt(place), captions, `${description} does not show the expected toggles`);
			});
		},

		/** The view on screen at the place shows exactly the given notes. */
		async shouldShow(...notes: string[]): Promise<void> {
			await eventually(async () => {
				const shown = await obsidian.notesShownAt(place);
				assert.deepEqual(ordered(shown.notes), ordered(notes), `The view "${shown.view}" of ${lowerFirst(description)} does not show the expected notes`);
			});
		},

		/**
		 * The view on screen at the place shows exactly the given notes, and goes on showing them for a
		 * while: a switch remembered for it would narrow it within a tenth of a second of coming on screen.
		 */
		async shouldGoOnShowing(...notes: string[]): Promise<void> {
			await this.shouldShow(...notes);
			await steadily(async () => {
				const shown = await obsidian.notesShownAt(place);
				assert.deepEqual(ordered(shown.notes), ordered(notes), `The view "${shown.view}" of ${lowerFirst(description)} did not go on showing its notes`);
			}, NARROWING_WINDOW_MS);
		},

		/** Each time the place is on screen, its view shows exactly the given notes. */
		async shouldShowInEach(...notes: string[]): Promise<void> {
			await eventually(async () => {
				const shown = await obsidian.notesShownInEachAt(place);
				assert.ok(shown.length > 1, `${description} is on screen ${shown.length} times, not more than once`);
				for (const [at, { view, notes: these }] of shown.entries()) {
					assert.deepEqual(ordered(these), ordered(notes), `The view "${view}" of ${lowerFirst(description)}, ${at + 1} from the top, does not show the expected notes`);
				}
			});
		},

		/** The place, on screen once, shows the toggle of the quick filter as switched on. */
		async shouldShowAsOn(caption: string): Promise<void> {
			await eventually(async () => {
				const on = await obsidian.quickFilterShownAsOnInEachAt(place, caption);
				assert.equal(on.length, 1, `${description} is on screen ${on.length} times, not once`);
				assert.ok(on[0], `${description} does not show the quick filter "${caption}" as on`);
			});
		},

		/** Each time the place is on screen, it shows the toggle of the quick filter as switched on. */
		async shouldShowAsOnInEach(caption: string): Promise<void> {
			await eventually(async () => {
				const on = await obsidian.quickFilterShownAsOnInEachAt(place, caption);
				assert.ok(on.length > 1, `${description} is on screen ${on.length} times, not more than once`);
				assert.ok(on.every(Boolean), `${description} does not show the quick filter "${caption}" as on each time it is on screen: ${on.map((one) => (one ? 'on' : 'not on')).join(', ')}`);
			});
		},

		/** Starts collecting what the base on screen at the place tells about itself. */
		async watchForSignals(): Promise<void> {
			await obsidian.watchSignals(place);
		},

		/**
		 * From now on something other than quick filters decides which notes the base at the place shows,
		 * as another plugin might: every note its own filters let through, whatever narrowing asks for.
		 */
		async keepEveryNoteWhateverNarrowsIt(): Promise<void> {
			await obsidian.keepEveryNoteAt(place);
		},

		/**
		 * From now on narrowing cannot be applied to the base at the place, as in a version of Obsidian
		 * quick filters cannot work with. The base goes on showing its notes as it always does. Quick
		 * filters have to be switched off while this is done: it comes before they act on the place.
		 */
		async makeNarrowingImpossible(): Promise<void> {
			await obsidian.makeNarrowingImpossibleAt(place);
		},

		/**
		 * Undoes `makeNarrowingImpossible`: from now on narrowing can be applied to the base at the place
		 * again, as it could at first. Nothing tells quick filters, and the base draws nothing anew for it.
		 */
		async makeNarrowingPossibleAgain(): Promise<void> {
			await obsidian.makeNarrowingPossibleAgainAt(place);
		},

		/**
		 * From now on quick filters find nothing at the place to have Bases judge criteria with, as in a
		 * version of Obsidian that keeps its evaluator elsewhere. The base goes on showing its notes as it
		 * always does. Quick filters have to be switched off while this is done: it comes before they act
		 * on the place.
		 */
		async takeTheEvaluatorAway(): Promise<void> {
			await obsidian.takeEvaluatorAwayAt(place);
		},

		/**
		 * From now on the evaluator quick filters find at the place fails on every note, whatever the
		 * criteria, as one might in a version of Obsidian that changed it. The base goes on showing its
		 * notes as it always does. Quick filters have to be switched off while this is done.
		 */
		async makeTheEvaluatorFail(): Promise<void> {
			await obsidian.makeEvaluatorFailAt(place);
		},

		/**
		 * From now on Obsidian works out which notes the base at the place shows in a way narrowing has
		 * no part in, as a later version of Obsidian might: what quick filters narrow with is still
		 * there and can be used, and nothing comes of using it.
		 */
		async leaveNarrowingWithoutEffect(): Promise<void> {
			await obsidian.leaveNarrowingWithoutEffectAt(place);
		},

		/**
		 * From now on something other than quick filters also has a say in which notes the base at the
		 * place shows, as another plugin might that comes to a base quick filters already narrow: it
		 * takes the notes as they come out of the narrowing and leaves out the named note.
		 */
		async haveSomethingElseLeaveOut(note: string): Promise<void> {
			await obsidian.leaveOutOnTopOfNarrowingAt(place, note);
		},

		/**
		 * From now on Obsidian does not get to working out the notes of the base at the place, as while
		 * it is busy with a large vault: whatever asks for them to be worked out again has to wait, and
		 * the base goes on showing what it showed.
		 */
		async holdBackWorkingOutItsNotes(): Promise<void> {
			await obsidian.holdBackWorkingOutAt(place);
		},

		/** Ends `holdBackWorkingOutItsNotes`: Obsidian works out the notes of the base at the place again, as was asked of it meanwhile. */
		async workOutItsNotesAgain(): Promise<void> {
			await obsidian.workOutAgainAt(place);
		},

		/** Remembers how quick filters are drawn at the place right now. */
		async rememberedAsDrawn() {
			const remembered = await obsidian.rememberQuickFiltersDrawnAt(place);
			return {
				/** Quick filters are drawn anew at the place since they were remembered, as they are each time Obsidian shows the view there anew. */
				async shouldBeDrawnAgain(): Promise<void> {
					await eventually(async () => {
						assert.ok(await obsidian.quickFiltersDrawnAgainAt(place, remembered), `Quick filters have not been drawn anew at ${lowerFirst(description)}`);
					});
				},
			};
		},

		/** Changes the base at the place to another of its views, through the list of views of Bases. */
		/**
		 * Sorts the view at the place by note name through Bases' own sort control there, and goes
		 * straight on, as a user does who does not wait: Bases writes the change a moment later.
		 */
		async sortByNoteNameAndGoStraightOn(): Promise<void> {
			await obsidian.sortViewByNoteNameAt(place);
		},

		async switchTo(view: string): Promise<void> {
			await obsidian.switchView(place, view);
		},

		/**
		 * Changes the base at the place, which is in front, to another of its views with the keyboard
		 * alone, through Obsidian's command for it. Nothing is clicked, so the keyboard is afterwards
		 * where Obsidian leaves it: where it was before the command was asked for.
		 */
		async switchToWithKeyboard(view: string): Promise<void> {
			await obsidian.switchViewByKeyboard(place, view);
		},

		/** The latest drawing the place signalled was of the named view, holding exactly the given notes. */
		async shouldHaveDrawn(view: string, ...notes: string[]): Promise<void> {
			await eventually(async () => {
				const { drawn } = await obsidian.signalsOf(place);
				assert.deepEqual(
					drawn.at(-1),
					{ view, notes: ordered(notes) },
					`${description} has not signalled the expected drawing; it signalled ${drawn.length} drawings`,
				);
			});
		},

		/** Even a brief change between two checks of the visible notes would leave a different drawing. */
		async shouldNeverHaveDrawnAnythingElse(view: string, ...notes: string[]): Promise<void> {
			const { drawn } = await obsidian.signalsOf(place);
			const expected = { view, notes: ordered(notes) };
			for (const drawing of drawn) {
				assert.deepEqual(drawing, expected, `${description} briefly showed different results`);
			}
		},

		/**
		 * The base at the place stops drawing: after the drawings it has signalled so far, none follows
		 * for a while. A base that is drawn again and again without end never gets there.
		 */
		async shouldComeToRest(): Promise<void> {
			await eventually(async () => {
				const drawnSoFar = (await obsidian.signalsOf(place)).drawn.length;
				await steadily(async () => {
					const drawnNow = (await obsidian.signalsOf(place)).drawn.length;
					assert.equal(drawnNow, drawnSoFar, `${description} goes on drawing: it signalled ${drawnNow} drawings, after ${drawnSoFar}`);
				}, REST_MS);
			});
		},

		/** The latest change of view the place signalled was to the named view. */
		async shouldHaveChangedViewTo(view: string): Promise<void> {
			await eventually(async () => {
				const { changedTo } = await obsidian.signalsOf(place);
				assert.equal(
					changedTo.at(-1),
					view,
					`${description} has not signalled a change to the view "${view}"; it signalled ${changedTo.length} changes of view`,
				);
			});
		},
	};
}

/** A description of a place, to go inside a sentence. */
function lowerFirst(description: string): string {
	return description.charAt(0).toLowerCase() + description.slice(1);
}

/** The places a base can be shown at. */
export const places = {
	/** Restores the open tabs as Obsidian does when it starts: a tab that is not in front waits until it is shown. */
	async restoreTabsAsAtStartup(): Promise<void> {
		await obsidian.restoreTabs();
	},

	/** Goes back to what the tab in front showed before, the way a user does with the tab's back button. */
	async goBackInTabInFront(): Promise<void> {
		await obsidian.goBackInTab();
	},

	tab(base: string) {
		return {
			...at({ base }, `The tab of the base "${base}"`),

			async bringToFront(): Promise<void> {
				await obsidian.showTabOf(base);
			},
		};
	},

	/**
	 * A base embedded in a note. Where the note embeds the base more than once, `which` picks one of the
	 * embeds, counted from 1 from the top; they are one place all the same.
	 */
	embed(base: string, { in: note, which }: { in: string; which?: number }) {
		const description = `The base "${base}" embedded in the note "${note}"`;
		return at({ note, base }, which === undefined ? description : `${description}, ${which} from the top`, which);
	},

	/** A base written in a note, by its position among the bases written there, counted from 1. */
	writtenBase(position: number, { in: note }: { in: string }) {
		return at({ note, writtenBase: position }, `Base ${position} written in the note "${note}"`);
	},
};
