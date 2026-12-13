import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import type { PillGesture, ToggleDrawing } from '../drivers/obsidian-driver';
import { ordered } from './collections';
import { eventually } from './eventually';
import { steadily } from './steadily';

/**
 * How long what asks for a caption is watched after a save it is to refuse. It closes within a
 * tenth of a second of a save it takes, so one still open after this time stays open.
 */
const QUESTION_WINDOW_MS = 500;

/**
 * How soon a view is to show what it offers after a change made in Bases, without waiting for
 * Bases to save the base, which it does about two seconds after the change.
 */
const AT_ONCE_MS = 1000;

/** How long after a change made in Bases the base may still be saved by Bases: the same window as for its file. */
const SAVE_WINDOW_MS = 4000;

/** The least width and height of something to be pressed with a finger, in pixels. */
const TOUCH_TARGET_PX = 44;

function quoted(text: string | null): string {
	return text === null ? 'nothing' : `"${text}"`;
}

function listed(items: readonly string[]): string {
	return items.map(quoted).join(', ');
}

/** Keep observations on the shared window serial and stop at the first mismatch. */
function checkCaptions(captions: string[], check: (caption: string) => Promise<void>): Promise<void> {
	return captions.reduce((previous, caption) => previous.then(() => check(caption)), Promise.resolve());
}

/** The open list of quick filters says this, and nothing else, of each of the quick filters. */
async function shouldBeListedAs(expected: ToggleDrawing, inWords: string, captions: string[]): Promise<void> {
	await eventually(async () => {
		await checkCaptions(captions, async caption => {
			assert.deepEqual(
				await obsidian.quickFilterListedAs(caption),
				expected,
				`The list of quick filters does not list the quick filter "${caption}" ${inWords} and nothing else`,
			);
		});
	});
}

export const quickFilters = {
	draft: {
		async name(caption: string): Promise<void> {
			await obsidian.nameNewQuickFilter(caption);
		},

		async describe(description: string): Promise<void> {
			await obsidian.describeDraft(description);
		},

		async requirePriority(priority: string): Promise<void> {
			await obsidian.addPriorityCondition(priority);
		},

		async startAnotherCondition(): Promise<void> {
			await obsidian.addUnfinishedCondition();
		},

		async create(): Promise<void> {
			await obsidian.createFromDraft();
			await quickFilters.preview.shouldBeClosed();
		},

		async saveChanges(): Promise<void> {
			await obsidian.saveSharedDraft();
			await quickFilters.preview.shouldBeClosed();
		},

		async startCopy(): Promise<void> {
			await obsidian.forkDraft();
		},

		async saveAsNew(caption: string): Promise<void> {
			await this.startCopy();
			await this.name(caption);
			await this.create();
		},

		async shouldOfferActions(...options: string[]): Promise<void> {
			await eventually(async () => {
				const shown = await obsidian.availabilityOptions();
				for (const option of options) assert.ok(shown.includes(option), `Cannot choose ${option}. The draft offers ${listed(shown)}`);
			});
		},

		async offerInAllViews(): Promise<void> {
			await obsidian.chooseAvailability('All views');
		},

		async selectViews(): Promise<void> {
			await obsidian.chooseAvailability('Selected');
		},

		async toggleView(view: string): Promise<void> {
			await obsidian.toggleDraftView(view);
		},

		async shouldAffect(...views: string[]): Promise<void> {
			await eventually(async () => {
				const shown = await obsidian.draftViews();
				assert.deepEqual(ordered(shown), ordered(views), `Expected changes in ${listed(views)}, saw ${listed(shown)}`);
			});
		},

		async shouldRefuseCreation(why: RegExp): Promise<void> {
			await obsidian.createFromDraft();
			await eventually(async () => {
				const problem = await obsidian.draftProblem();
				assert.match(problem ?? '', why, `The draft should explain why it cannot be created, but says ${quoted(problem)}`);
			});
		},
	},

	preview: {
		async changePriorityTo(priority: string): Promise<void> {
			await obsidian.changePreviewPriority(priority);
		},

		async shouldMatch(...notes: string[]): Promise<void> {
			await eventually(async () => {
				const shown = await obsidian.previewMatches();
				assert.ok(shown, 'No quick filter preview is open');
				const summary = notes.length === 1 ? '1 match' : `${notes.length} matches`;
				assert.equal(shown.summary, summary, `The preview says "${shown.summary}" instead of "${summary}"`);
				assert.deepEqual(ordered(shown.names), ordered(notes), `Expected ${listed(notes)} in the preview, saw ${listed(shown.names)}`);
			});
		},

		async cancel(): Promise<void> {
			await obsidian.cancelPreview();
		},

		async shouldBeClosed(): Promise<void> {
			await eventually(async () => {
				assert.equal(await obsidian.previewMatches(), null, 'The quick filter preview is still open');
			});
		},

		async cancelIfOpen(): Promise<void> {
			if (await obsidian.previewMatches()) {
				await this.cancel();
			}
		},
	},

	async shouldHaveLoadedWithoutErrors(): Promise<void> {
		const problems = await obsidian.pluginLoadProblems();
		assert.deepEqual(problems, [], 'Quick filters did not load cleanly');
	},

	/** Switches quick filters off altogether: from then on Obsidian runs as on a device that does not have them. */
	async switchOff(): Promise<void> {
		await obsidian.switchOffQuickFilters();
	},

	/**
	 * Switches quick filters on again, the way a user does in the settings of Obsidian: they start
	 * with whatever is open. Nothing happens when they are on already.
	 */
	async switchBackOn(): Promise<void> {
		await obsidian.switchOnQuickFilters();
	},

	/** Obsidian shows a notice, the kind that goes away by itself, in which quick filters say they are unavailable; and it shows one such notice only. */
	async shouldSayInANoticeThatTheyAreUnavailable(): Promise<void> {
		await eventually(async () => {
			const notices = await obsidian.noticesShown();
			assert.ok(
				notices.length === 1 && /quick filters are unavailable/i.test(notices[0] ?? ''),
				`Obsidian does not show one notice that says quick filters are unavailable; it shows ${listed(notices) || 'none'}`,
			);
		});
	},

	/**
	 * Obsidian shows a notice, the kind that goes away by itself, which says that nothing was
	 * saved and, in words that match, why; and it shows one notice only.
	 */
	async shouldSayInANoticeThatNothingWasSaved(why: RegExp): Promise<void> {
		await eventually(async () => {
			const notices = await obsidian.noticesShown();
			assert.ok(
				notices.length === 1 && /nothing was saved/i.test(notices[0] ?? '') && why.test(notices[0] ?? ''),
				`Obsidian does not show one notice that says nothing was saved and why (${why}); it shows ${listed(notices) || 'none'}`,
			);
		});
	},

	/**
	 * Obsidian shows a notice, the kind that goes away by itself, which says that nothing was
	 * changed and, in words that match, why; and it shows one notice only.
	 */
	async shouldSayInANoticeThatNothingWasChanged(why: RegExp): Promise<void> {
		await eventually(async () => {
			const notices = await obsidian.noticesShown();
			assert.ok(
				notices.length === 1 && /nothing was changed/i.test(notices[0] ?? '') && why.test(notices[0] ?? ''),
				`Obsidian does not show one notice that says nothing was changed and why (${why}); it shows ${listed(notices) || 'none'}`,
			);
		});
	},

	/**
	 * Obsidian shows a notice, the kind that goes away by itself, which says that nothing was
	 * renamed and, in words that match, why; and it shows one notice only.
	 */
	async shouldSayInANoticeThatNothingWasRenamed(why: RegExp): Promise<void> {
		await eventually(async () => {
			const notices = await obsidian.noticesShown();
			assert.ok(
				notices.length === 1 && /nothing was renamed/i.test(notices[0] ?? '') && why.test(notices[0] ?? ''),
				`Obsidian does not show one notice that says nothing was renamed and why (${why}); it shows ${listed(notices) || 'none'}`,
			);
		});
	},

	/** Obsidian shows a notice, the kind that goes away by itself, which says, in words that match, what was done; and it shows one notice only. */
	async shouldSayInANotice(words: RegExp): Promise<void> {
		await eventually(async () => {
			const notices = await obsidian.noticesShown();
			assert.ok(
				notices.length === 1 && words.test(notices[0] ?? ''),
				`Obsidian does not show one notice that says ${words}; it shows ${listed(notices) || 'none'}`,
			);
		});
	},

	/** Clicks away every notice on screen, the way a user does who does not wait for it to go. */
	async dismissNotices(): Promise<void> {
		await obsidian.dismissNotices();
	},

	/** Obsidian shows no notice right now. One look: a notice that is raised is on screen at once, and goes away by itself. */
	async shouldShowNoNotice(): Promise<void> {
		assert.deepEqual(await obsidian.noticesShown(), [], 'Obsidian shows a notice');
	},

	/**
	 * Dismisses the list of quick filters that is open over the window, with the key that dismisses
	 * a list, as a user does who is done with it. Nothing is pressed when no such list is open.
	 */
	async dismissList(): Promise<void> {
		await obsidian.dismissQuickFilterList();
	},

	/**
	 * Dismisses whatever saving a filter as a quick filter left open over the window, the menu of
	 * the actions or something that asks, with the key that dismisses them. Nothing is pressed when
	 * nothing of the kind is open.
	 */
	async dismissSaving(): Promise<void> {
		await obsidian.dismissQuickFilterActions();
	},

	/** What asks for the caption of a quick filter, open over the window. */
	captionQuestion: {
		/** Types into the box the caption is asked for in, key by key, after whatever the box holds. */
		async type(text: string): Promise<void> {
			await obsidian.typeCaptionAsked(text);
		},

		/** Types into the box the caption is asked for in, key by key, in place of whatever the box holds. */
		async typeInPlace(text: string): Promise<void> {
			await obsidian.typeCaptionAskedInPlace(text);
		},

		/** Presses the button that saves, the way a user does, whatever the box holds. */
		async save(): Promise<void> {
			await obsidian.saveCaptionAsked();
		},

		/**
		 * The caption is still asked for, and what asks says, in words, something that matches: why
		 * it did not save. Watched for a moment, since a question that is about to go is still there at first.
		 */
		async shouldStillAskAndSay(words: RegExp): Promise<void> {
			await steadily(async () => {
				const asked = await obsidian.captionAsked();
				assert.ok(asked, 'Nothing asks for the caption of a quick filter any more');
				assert.match(asked.says ?? '', words, 'What asks for the caption of a quick filter does not say why it did not save');
			}, QUESTION_WINDOW_MS);
		},

		/** The caption is asked for, and what asks says, in words, something that matches about what the box holds. */
		async shouldAskAndSay(words: RegExp): Promise<void> {
			await eventually(async () => {
				const asked = await obsidian.captionAsked();
				assert.ok(asked, 'Nothing asks for the caption of a quick filter');
				assert.match(asked.says ?? '', words, 'What asks for the caption of a quick filter does not say the expected about the caption');
			});
		},

		/** The caption is asked for, and what asks says nothing against what the box holds. */
		async shouldAskAndSayNothing(): Promise<void> {
			await eventually(async () => {
				const asked = await obsidian.captionAsked();
				assert.ok(asked, 'Nothing asks for the caption of a quick filter');
				assert.equal(asked.says, null, 'What asks for the caption of a quick filter says something against the caption');
			});
		},
	},

	/** What asks whether to replace a quick filter the base already has, open over the window. */
	replacingQuestion: {
		/** It is asked whether to replace a quick filter, and what asks names the quick filter by its caption, in quotes. */
		async shouldAskAbout(caption: string): Promise<void> {
			await eventually(async () => {
				const asked = await obsidian.whetherAsked();
				assert.ok(asked !== null, 'Nothing asks whether to replace a quick filter');
				assert.ok(/replace/i.test(asked) && asked.includes(`"${caption}"`), `What asks does not ask whether to replace the quick filter "${caption}"; it says "${asked}"`);
			});
		},

		/** Presses the button that does not replace, the way a user does who thinks better of it. */
		async decline(): Promise<void> {
			await obsidian.answerWhether('cancel');
		},

		/** Presses the button that replaces, the way a user does who means it. */
		async replace(): Promise<void> {
			await obsidian.answerWhether('go ahead');
		},

		/**
		 * Presses the key that confirms as the question opens, the way a user does who types on
		 * without reading: wherever the keyboard starts in the question is what gets pressed.
		 */
		async pressTheKeyThatConfirms(): Promise<void> {
			await obsidian.answerWhether('key that confirms');
		},
	},

	/** What asks whether to delete a quick filter, open over the window. */
	deletingQuestion: {
		/**
		 * It is asked whether to delete a quick filter; what asks names the quick filter by its
		 * caption, in quotes, and says how many views of the base offer it.
		 */
		async shouldAskAbout(caption: string, views: number): Promise<void> {
			await eventually(async () => {
				const asked = await obsidian.whetherAsked();
				assert.ok(asked !== null, 'Nothing asks whether to delete a quick filter');
				assert.ok(/delete/i.test(asked) && asked.includes(`"${caption}"`), `What asks does not ask whether to delete the quick filter "${caption}"; it says "${asked}"`);
				assert.match(asked, new RegExp(String.raw`\b${views} views? `), `What asks does not say that ${views} of the views of the base offer the quick filter "${caption}"; it says "${asked}"`);
			});
		},

		/** Presses the button that does not delete, the way a user does who thinks better of it. */
		async decline(): Promise<void> {
			await obsidian.answerWhether('cancel');
		},

		/** Presses the button that deletes, the way a user does who means it. */
		async confirm(): Promise<void> {
			await obsidian.answerWhether('go ahead');
		},

		/**
		 * Deletes with the keyboard alone, the way a user does who uses no pointer: goes from where
		 * the keyboard starts in the question to the button that deletes, key by key, and presses it
		 * with a key.
		 */
		async confirmWithKeyboard(): Promise<void> {
			await obsidian.answerWhether('keys that go ahead');
		},

		/**
		 * Presses the key that confirms as the question opens, the way a user does who types on
		 * without reading: wherever the keyboard starts in the question is what gets pressed.
		 */
		async pressTheKeyThatConfirms(): Promise<void> {
			await obsidian.answerWhether('key that confirms');
		},
	},

	/** What asks which quick filter to add to a view, open over the window. */
	adding: {
		/** It offers to add exactly these quick filters, by caption, in this order. */
		async shouldOffer(...captions: string[]): Promise<void> {
			await eventually(async () => {
				const offered = await obsidian.quickFiltersOfferedToAdd();
				assert.ok(offered !== null, 'Nothing asks which quick filter to add to a view');
				assert.deepEqual(offered, captions, 'What asks which quick filter to add to a view does not offer the expected ones');
			});
		},

		/** Chooses, by its caption, the quick filter to add, the way a user does: with a click on it. */
		async choose(caption: string): Promise<void> {
			await obsidian.chooseQuickFilterToAdd(caption);
		},
	},

	/** The menu of actions that is open over the window: the actions of one quick filter, or of the quick filters of a view. */
	actions: {
		/** The menu offers each of these actions, by what it is called there, as one that can be taken. */
		async shouldOffer(...titles: string[]): Promise<void> {
			await eventually(async () => {
				const offered = await obsidian.actionsShown();
				for (const title of titles) {
					const action = offered.find((candidate) => candidate.title === title);
					assert.ok(action, `No menu is open that offers "${title}"; what is offered: ${listed(offered.map(candidate => candidate.title)) || 'nothing'}`);
					assert.ok(!action.withheld, `The menu shows "${title}" as something that cannot be done`);
				}
			});
		},

		/** The menu that is open does not show the action, by what it is called there, at all. */
		async shouldNotShow(title: string): Promise<void> {
			await eventually(async () => {
				const shown = await obsidian.actionsShown();
				assert.ok(shown.length > 0, 'No menu of actions is open');
				assert.ok(!shown.some((action) => action.title === title), `The menu shows "${title}"`);
			});
		},

		/** The menu shows the action, by what it is called there, as one that cannot be taken, and says why with it, in words that match. */
		async shouldWithhold(title: string, why: RegExp): Promise<void> {
			await eventually(async () => {
				const offered = await obsidian.actionsShown();
				const action = offered.find((candidate) => candidate.title === title);
				assert.ok(action, `No menu is open that shows "${title}"; what is shown: ${listed(offered.map(candidate => candidate.title)) || 'nothing'}`);
				assert.ok(action.withheld, `The menu offers "${title}" as something that can be done`);
				assert.match(action.says ?? '', why, `The menu does not say why "${title}" cannot be done`);
			});
		},

		/** Takes one of the actions of the menu with the keyboard alone: goes to it with the arrow keys, and presses the key that confirms. */
		async takeWithKeyboard(title: string): Promise<void> {
			await obsidian.takeActionShownByKeyboard(title);
		},

		/** Dismisses the menu with the key that dismisses a menu, pressed once, as a user does who takes none of its actions. */
		async dismiss(): Promise<void> {
			await obsidian.dismissActionsShown();
		},
	},

	/** Nothing asks anything over the window, a dialog or a list to choose from; watched for a moment. */
	async shouldAskNothing(): Promise<void> {
		await steadily(async () => {
			assert.equal(await obsidian.somethingAsks(), false, 'Something asks over the window');
		}, QUESTION_WINDOW_MS);
	},

	/** No list of quick filters is open over the window. */
	async shouldShowNoList(): Promise<void> {
		await eventually(async () => {
			assert.ok(!(await obsidian.quickFilterListOpen()), 'A list of quick filters is open');
		});
	},

	/**
	 * The quick filters of a base that is open in a tab behind another tab: what its toolbar holds,
	 * drawn for the moment the tab is shown. The tab is left where it is.
	 */
	inTabBehind(base: string) {
		return {
			/**
			 * The toggle of the quick filter is drawn as applying: its quick filter is switched on, and
			 * the notes are not known to be narrowed by it yet. It is not drawn as on, and not as disabled.
			 */
			async shouldHoldAsApplying(caption: string): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.quickFilterDrawnBehind(base, caption),
						{ on: false, applying: true, disabled: false },
						`The tab of the base "${base}", behind another tab, does not hold the quick filter "${caption}" drawn as applying and nothing else`,
					);
				});
			},
		};
	},

	/** The quick filters a view of a base offers, where that view is on screen. */
	inView(base: string, view: string) {
		return {
			/**
			 * Saves the filter of the view as a quick filter with the caption, the way a user does: opens
			 * the actions of quick filters in the toolbar of the view, chooses to save the filter of the
			 * view, the whole of it where it is asked what of it to save, types the caption where it is
			 * asked for, and saves.
			 */
			async saveFilterAs(caption: string): Promise<void> {
				await obsidian.saveViewFilterAsQuickFilter(base, view, caption);
			},

			/**
			 * Saves one of the conditions the filter of the view requires as a quick filter with the
			 * caption, the way a user does: as `saveFilterAs`, and where it is asked what of the filter
			 * to save, chooses the condition, by the way it is written there.
			 */
			async saveConditionAs(condition: string, caption: string): Promise<void> {
				await obsidian.saveViewFilterAsQuickFilter(base, view, caption, condition);
			},

			/**
			 * Asks to save the filter of the view as a quick filter, the way a user does, as far as the
			 * question for the caption: opens the actions of quick filters in the toolbar of the view and
			 * chooses to save the filter of the view. The caption is then asked for, with nothing typed.
			 */
			async askToSaveFilter(): Promise<void> {
				await obsidian.askToSaveViewFilter(base, view);
			},

			/**
			 * The actions of quick filters of the view show saving its filter as something that cannot
			 * be done, and say why with it, in words that match; and pressing it all the same asks
			 * nothing, watched for a moment.
			 */
			async shouldWithholdSavingFilter(why: RegExp): Promise<void> {
				const where = `the view "${view}" of the base "${base}"`;
				const shown = await obsidian.tryToSaveViewFilter(base, view);
				assert.ok(shown.withheld, `The actions of quick filters of ${where} offer to save its filter`);
				assert.match(shown.says ?? '', why, `The actions of quick filters of ${where} do not say why its filter cannot be saved`);
				await steadily(async () => {
					assert.equal(await obsidian.somethingAsks(), false, `Something asks after saving the filter of ${where} was pressed`);
				}, QUESTION_WINDOW_MS);
			},

			/**
			 * Asking to save the filter of the view, the way a user does, asks for the caption straight
			 * away: it is not asked what of the filter to save, so the whole filter is all there is to
			 * save. The question for the caption is left open, with nothing typed.
			 */
			async shouldOfferToSaveTheWholeFilterOnly(): Promise<void> {
				const offered = await obsidian.whatToSaveAskedOfViewFilter(base, view);
				assert.equal(
					offered,
					null,
					`Saving the filter of the view "${view}" of the base "${base}" asks what of the filter to save, and offers ${listed(offered ?? [])}`,
				);
			},

			/**
			 * Saves the filter of the view as a quick filter with the caption, with the keyboard alone:
			 * goes to the actions of quick filters in the toolbar of the view key by key, opens them,
			 * goes to the action that saves the filter of the view, types the caption where it is asked
			 * for, and saves with the key that confirms.
			 */
			async saveFilterWithKeyboardAs(caption: string): Promise<void> {
				await obsidian.saveViewFilterAsQuickFilterByKeyboard(base, view, caption);
			},

			/**
			 * Saves one of the conditions the filter of the view requires as a quick filter with the
			 * caption, with the keyboard alone: as `saveFilterWithKeyboardAs`, and where it is asked
			 * what of the filter to save, goes to the condition with the arrow keys and takes it with
			 * the key that confirms.
			 */
			async saveConditionWithKeyboardAs(condition: string, caption: string): Promise<void> {
				await obsidian.saveViewFilterAsQuickFilterByKeyboard(base, view, caption, condition);
			},

			/**
			 * Opens the actions of the quick filter, the way a user does: presses the button of the
			 * actions in its row of the list of quick filters of the view, which is opened when it is not open.
			 */
			async openActionsOf(caption: string): Promise<void> {
				await obsidian.openActionsOfQuickFilter(base, view, caption);
			},

			async preview(caption: string): Promise<void> {
				await this.edit(caption);
			},

			async openPillActions(caption: string, gesture: PillGesture): Promise<void> {
				await obsidian.openPillActions(base, view, caption, gesture);
			},

			async previewByKeyboard(caption: string): Promise<void> {
				await this.openActionsOf(caption);
				await quickFilters.actions.shouldOffer('Edit');
				await quickFilters.actions.takeWithKeyboard('Edit');
			},

			/**
			 * Opens the actions of the quick filter with the keyboard alone, in the list of quick
			 * filters, which is open: goes down the list key by key until it is on the quick filter, and
			 * presses the keys the list says open the actions.
			 */
			async openActionsWithKeyboardOf(caption: string): Promise<void> {
				await obsidian.openActionsOfQuickFilterByKeyboard(caption);
			},

			/** The list of quick filters, which is open, says on screen which keys open the actions of the quick filter it has picked out. */
			async shouldSayInListWhichKeyOpensActions(): Promise<void> {
				await eventually(async () => {
					const said = await obsidian.keysSaidInQuickFilterList();
					const actions = said.map(({ keys, does }) => `${keys}: ${does}`);
					assert.ok(
						said.some(({ keys, does }) => keys === 'shift ↵' && /actions/i.test(does)),
						`The list of quick filters does not say which keys open the actions of a quick filter; it says ${listed(actions) || 'nothing'}`,
					);
				});
			},

			/**
			 * Starts editing the quick filter in the view, the way a user does: opens the list of the
			 * quick filters of the view, opens the actions of the quick filter in its row there, and
			 * chooses to edit it.
			 */
			async edit(caption: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'edit');
			},

			async copyToViewFilter(caption: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'copyToView');
			},

			/**
			 * Renames the quick filter, the way a user does: opens the list of the quick filters of the
			 * view, opens the actions of the quick filter in its row there, chooses to rename it, and,
			 * where the caption is asked for with the present one filled in, types the new caption in
			 * its place and saves.
			 */
			async rename(caption: string, to: string): Promise<void> {
				await this.askToRename(caption, to);
				await obsidian.saveCaptionAsked();
			},

			/** Renames the quick filter as `rename` does, as far as the new caption typed where the caption is asked for, which is left open. */
			async askToRename(caption: string, to: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'rename');
				await eventually(async () => {
					const asked = await obsidian.captionAsked();
					assert.ok(asked, 'Nothing asks for the caption to rename a quick filter to');
					assert.equal(asked.holds, caption, 'What asks for the caption to rename a quick filter to does not have its present caption filled in');
				});
				await obsidian.typeCaptionAskedInPlace(to);
			},

			/**
			 * Deletes the quick filter, the way a user does: opens the list of the quick filters of the
			 * view, opens the actions of the quick filter in its row there, chooses to delete it, and,
			 * asked whether to delete it, says yes.
			 */
			async delete(caption: string): Promise<void> {
				await this.askToDelete(caption);
				await obsidian.answerWhether('go ahead');
			},

			/** Deletes the quick filter as `delete` does, as far as the question whether to delete it, which is left open. */
			async askToDelete(caption: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'delete');
			},

			/**
			 * Removes the quick filter from the view, the way a user does: opens the list of the quick
			 * filters of the view, opens the actions of the quick filter in its row there, and chooses to
			 * remove it from this view.
			 */
			async removeFromView(caption: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'remove');
			},

			/**
			 * Pins the quick filter in the view, the way a user does: opens the list of the quick filters
			 * of the view, opens the actions of the quick filter in its row there, and chooses to pin it.
			 */
			async pin(caption: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'pin');
			},

			/** Unpins the quick filter in the view, the way a user does, as `pin` pins it. */
			async unpin(caption: string): Promise<void> {
				await obsidian.takeActionOnQuickFilter(base, view, caption, 'unpin');
			},

			/** Opens the actions of the quick filters of the view, from search, and leaves them open. */
			async openActions(): Promise<void> {
				await obsidian.openActionsOfView(base, view);
			},

			async startNewQuickFilter(): Promise<void> {
				await obsidian.openNewQuickFilter(base, view);
			},

			async startNewQuickFilterByKeyboard(): Promise<void> {
				await this.openActions();
				await quickFilters.actions.shouldOffer('New quick filter');
				await quickFilters.actions.takeWithKeyboard('New quick filter');
			},

			/**
			 * Asks to add a quick filter to the view, the way a user does: opens the actions of the
			 * quick filters of the view and takes the one that adds a quick filter. What asks which one
			 * is left open.
			 */
			async askToAddToView(): Promise<void> {
				await obsidian.askToAddQuickFilterToView(base, view);
			},

			/** Adds a quick filter its base defines to the view, the way a user does: asks to add one, and chooses it by its caption. */
			async addToView(caption: string): Promise<void> {
				await obsidian.askToAddQuickFilterToView(base, view);
				await obsidian.chooseQuickFilterToAdd(caption);
			},

			/**
			 * Saves the copy that is being edited in the filter of the view over the quick filter it is
			 * a copy of, the way a user does: presses the button that saves over where the view says the
			 * quick filter is being edited, saves under the caption that is filled in where the caption
			 * is asked for, and, asked whether to replace that quick filter, replaces it.
			 */
			async saveCopyOver(caption: string): Promise<void> {
				await this.saveCopyOverAsFarAsReplacing(caption);
				await obsidian.answerWhether('go ahead');
			},

			/**
			 * Saves the copy that is being edited in the filter of the view over the quick filter it is a
			 * copy of, with the keyboard alone: goes to the button that saves over key by key, presses
			 * it, saves under the caption that is filled in with the key that confirms, and, asked
			 * whether to replace, goes to the button that replaces and presses it.
			 */
			async saveCopyOverWithKeyboard(): Promise<void> {
				await obsidian.saveCopyOverByKeyboard(base, view);
			},

			/**
			 * Starts saving the copy that is being edited in the filter of the view over the quick filter
			 * it is a copy of, as `saveCopyOver` does, as far as the question whether to replace that
			 * quick filter, which is left open.
			 */
			async saveCopyOverAsFarAsReplacing(caption: string): Promise<void> {
				await obsidian.askToSaveCopyOver(base, view);
				await eventually(async () => {
					const asked = await obsidian.captionAsked();
					assert.ok(asked, 'Nothing asks for the caption to save the copy of a quick filter under');
					assert.equal(asked.holds, caption, 'What asks for the caption to save the copy of a quick filter under does not have the caption of that quick filter filled in');
				});
				await obsidian.saveCaptionAsked();
				await quickFilters.replacingQuestion.shouldAskAbout(caption);
			},

			/** Presses the button that saves the copy over its quick filter, where the view says the quick filter is being edited, and nothing more. */
			async pressSaveOver(): Promise<void> {
				await obsidian.pressSaveCopyOver(base, view);
			},

			/**
			 * Discards the copy that is being edited in the filter of the view, the way a user does:
			 * presses the button that discards it where the view says the quick filter is being edited.
			 */
			async discardCopy(): Promise<void> {
				await obsidian.discardCopy(base, view);
			},

			/**
			 * The view says, in words that stay on screen, that the quick filter is being edited in it,
			 * and offers there, as buttons, to save the copy over it and to discard the copy.
			 */
			async shouldSayItIsEditing(caption: string): Promise<void> {
				await eventually(async () => {
					const said = await obsidian.editingSaidIn(base, view);
					const where = `The view "${view}" of the base "${base}"`;
					assert.equal(said?.says, `Editing ${caption}`, `${where} does not say that the quick filter "${caption}" is being edited`);
					assert.deepEqual(said.offers, ['Save over', 'Discard copy'], `${where} does not offer to save the copy over the quick filter "${caption}" and to discard it`);
				});
			},

			/** The view says nothing about a quick filter being edited in it; watched for a moment. */
			async shouldNotSayItIsEditing(): Promise<void> {
				await steadily(async () => {
					const said = await obsidian.editingSaidIn(base, view);
					assert.equal(said, null, `The view "${view}" of the base "${base}" says that a quick filter is being edited: "${said?.says}"`);
				}, QUESTION_WINDOW_MS);
			},

			/** Switches the quick filter on with its toggle in the view, the way a user does. */
			async switchOn(caption: string): Promise<void> {
				await obsidian.switchOnQuickFilter(base, view, caption);
			},

			/** Switches the quick filter off with its toggle in the view, the way a user does. */
			async switchOff(caption: string): Promise<void> {
				await obsidian.switchOffQuickFilter(base, view, caption);
			},

			/** Switches the quick filter on, or off when it is on, with a tap of a finger on its toggle, as on a touch screen. */
			async tap(caption: string): Promise<void> {
				await obsidian.tapQuickFilterToggle(base, view, caption);
			},

			/**
			 * Switches the quick filter on or off with the keyboard alone, as a user who uses no pointer
			 * does: goes to its toggle in the view key by key, and presses the key that switches it.
			 */
			async switchWithKeyboard(caption: string): Promise<void> {
				await obsidian.switchQuickFilterByKeyboard(base, view, caption);
			},

			/**
			 * Clicks the toggle of the quick filter, which is all a user does to switch one on or off,
			 * whatever the toggle shows and whether or not it lets itself be switched.
			 */
			async clickToggleOf(caption: string): Promise<void> {
				await obsidian.switchOffQuickFilter(base, view, caption);
			},

			/**
			 * Whoever looks for quick filters in the view is offered these, in this order, and no other:
			 * they are what the list of the view holds, pinned or not. The list is opened to see, and
			 * dismissed again.
			 */
			async shouldOffer(...captions: string[]): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.quickFiltersOfferedIn(base, view),
						captions,
						`The view "${view}" of the base "${base}" does not offer the expected quick filters`,
					);
				});
			},

			/**
			 * The view keeps a place for quick filters in its toolbar, whether or not it has any to offer:
			 * the control that opens its list of quick filters is shown there.
			 */
			async shouldKeepAPlaceForThem(): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.placeForQuickFiltersKeptIn(base, view),
						`The view "${view}" of the base "${base}" keeps no place for quick filters in its toolbar`,
					);
				});
			},

			/** Opens the list of the quick filters the view offers, with a click on its control in the toolbar of the view. */
			async openList(): Promise<void> {
				await obsidian.openQuickFilterList(base, view);
			},

			/**
			 * Opens the list of the quick filters the view offers with the keyboard alone, as a user who
			 * uses no pointer does: goes to its control in the toolbar of the view key by key, and presses
			 * the key that presses a button.
			 */
			async openListWithKeyboard(): Promise<void> {
				await obsidian.openQuickFilterListByKeyboard(base, view);
			},

			/** Type directly from the toolbar with search closed. */
			async searchFromToolbar(words: string): Promise<void> {
				await obsidian.searchFromToolbar(base, view, words);
			},

			async shouldDescribe(caption: string, text: string): Promise<void> {
				await eventually(async () => {
					assert.equal(await obsidian.cardSummary(caption), text, `The card for ${caption} should say "${text}"`);
				});
			},

			async shouldOfferScopes(...scopes: string[]): Promise<void> {
				await eventually(async () => {
					const options = await obsidian.searchScopes();
					for (const scope of scopes) assert.ok(options.includes(scope), `Search does not offer ${scope}. It offers ${listed(options)}`);
				});
			},

			async searchListFor(words: string): Promise<void> {
				await obsidian.searchQuickFilterList(words);
			},

			async searchEntireBase(): Promise<void> {
				await obsidian.searchEntireBase();
			},

			async shouldOfferToAdd(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(await obsidian.offersToAdd(caption), `The base should offer "${caption}" to add to this view.`);
				});
			},

			async shouldShowAdded(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(await obsidian.showsAdded(caption), `Expected "${caption}" marked Added in the open list.`);
				});
			},

			async shouldShowPin(caption: string, pinned: boolean): Promise<void> {
				await eventually(async () => {
					assert.equal(await obsidian.cardPinned(caption), pinned, `Expected "${caption}" ${pinned ? 'pinned' : 'unpinned'} in the open list.`);
				});
			},

			async addFromCard(caption: string): Promise<void> {
				await obsidian.addFromCard(caption);
			},

			async addTogether(first: string, second: string): Promise<void> {
				await obsidian.addFromCardsTogether(first, second);
			},

			async pinFromCard(caption: string): Promise<void> {
				await obsidian.pinFromCard(caption);
			},

			async inspectCard(caption: string): Promise<void> {
				await obsidian.inspectCard(caption);
			},

			async shouldShowAvailability(text: string): Promise<void> {
				await eventually(async () => {
					assert.equal(await obsidian.inspectedAvailability(), text, 'Expected the current assignments in the inspector.');
				});
			},

			async shouldOfferInInspector(...actions: string[]): Promise<void> {
				await eventually(async () => {
					const options = await obsidian.inspectorActions();
					for (const action of actions) assert.ok(options.includes(action), `Inspector should offer ${action}. It offers ${listed(options)}`);
				});
			},

			async takeInspectorAction(action: 'Edit' | 'Duplicate'): Promise<void> {
				await obsidian.takeInspectorAction(action);
			},

			async shouldShowQuery(query: string): Promise<void> {
				await eventually(async () => {
					assert.equal(await obsidian.inspectedQuery(), query, 'The inspected query should match the filter in the base.');
				});
			},

			/** Presses the switch on a card in the open list. */
			async chooseFromList(caption: string): Promise<void> {
				await obsidian.chooseFromQuickFilterList(caption);
			},

			/**
			 * Chooses the quick filter from the list of quick filters, which is open, with the keyboard
			 * alone: goes down the list key by key until it is on the quick filter, and presses Enter.
			 */
			async chooseFromListWithKeyboard(caption: string): Promise<void> {
				await obsidian.chooseFromQuickFilterListByKeyboard(caption);
			},

			/** The list of quick filters, which is open, holds these quick filters, in this order, and no other. */
			async shouldFindInList(...captions: string[]): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.quickFiltersInList(),
						captions,
						`The list of quick filters of the view "${view}" of the base "${base}" does not hold the expected quick filters`,
					);
				});
			},

			/** The list of quick filters, which is open, says, where its quick filters would be, that no quick filters match. */
			async shouldSayInListThatNoQuickFiltersMatch(): Promise<void> {
				await eventually(async () => {
					assert.equal(
						await obsidian.whatQuickFilterListSaysInsteadOfQuickFilters(),
						'No quick filters match',
						`The list of quick filters of the view "${view}" of the base "${base}" does not say that no quick filters match`,
					);
				});
			},

			/** Presses, in the search of the list of quick filters, which is open, the key that chooses what the list has picked out. */
			async pressTheKeyThatChoosesFromList(): Promise<void> {
				await obsidian.pressChoosingKeyInQuickFilterList();
			},

			/** The list of quick filters, which is open, says of each of the quick filters that it is on, and nothing else. */
			async shouldListAsOn(...captions: string[]): Promise<void> {
				await shouldBeListedAs({ on: true, applying: false, disabled: false }, 'as on', captions);
			},

			/** The list of quick filters, which is open, says of each of the quick filters that it is off, and that it can be switched. */
			async shouldListAsOff(...captions: string[]): Promise<void> {
				await shouldBeListedAs({ on: false, applying: false, disabled: false }, 'as off', captions);
			},

			/**
			 * The list of quick filters, which is open, says of the quick filter that it is applying:
			 * switched on, with the notes not known to be narrowed by it yet. It does not say on.
			 */
			async shouldListAsApplying(caption: string): Promise<void> {
				await shouldBeListedAs({ on: false, applying: true, disabled: false }, 'as applying', [caption]);
			},

			/**
			 * The list of quick filters, which is open, says of each of the quick filters that it is
			 * unavailable: it cannot be switched, and it is not said to be on.
			 */
			async shouldListAsUnavailable(...captions: string[]): Promise<void> {
				await shouldBeListedAs({ on: false, applying: false, disabled: true }, 'as unavailable', captions);
			},

			/**
			 * The list of quick filters, which is open, says of the quick filter that it is invalid, and
			 * says why in words under its caption.
			 */
			async shouldListAsInvalid(caption: string): Promise<void> {
				await eventually(async () => {
					const why = await obsidian.whyListedAsInvalid(caption);
					assert.ok(
						why !== null && why !== '',
						`The list of quick filters of the view "${view}" of the base "${base}" does not list the quick filter "${caption}" as invalid, with why`,
					);
				});
			},

			/**
			 * The control that opens the list of quick filters shows that the keyboard is on it: it has
			 * the keyboard, and shows it as Obsidian does for what a key pressed now would go to.
			 */
			async shouldShowThatTheKeyboardIsOnTheListControl(): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.keyboardShownOnQuickFilterListControl(base, view),
						`The view "${view}" of the base "${base}" does not show that the keyboard is on the control of its list of quick filters`,
					);
				});
			},

			/**
			 * The toggle of the quick filter is in sight as the view stands: whole within the window, with
			 * nothing over it, so it can be pressed where it is, without scrolling or looking for it.
			 */
			async shouldHaveInSight(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.quickFilterToggleInSight(base, view, caption),
						`The toggle of the quick filter "${caption}" is not in sight in the view "${view}" of the base "${base}"`,
					);
				});
			},

			/**
			 * The toggle of the quick filter is large enough to be pressed with a finger: at least 44 pixels
			 * high and as wide, the least a target for touch should be.
			 */
			async shouldBeLargeEnoughToTouch(caption: string): Promise<void> {
				await eventually(async () => {
					const { width, height } = await obsidian.quickFilterToggleSize(base, view, caption);
					assert.ok(
						width >= TOUCH_TARGET_PX && height >= TOUCH_TARGET_PX,
						`The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" is ${Math.round(width)} by ${Math.round(height)} pixels, smaller than ${TOUCH_TARGET_PX} by ${TOUCH_TARGET_PX}`,
					);
				});
			},

			/**
			 * Where the toggle of the quick filter lies in the window right now, remembered: a pointer on
			 * its way to the toggle goes there.
			 */
			async toggleAsItLies(caption: string) {
				const before = await obsidian.quickFilterTogglePosition(base, view, caption);
				return {
					/** The toggle still lies where it lay when it was remembered, give or take a pixel: a pointer that went there reaches it. */
					async shouldStillLieWhereItLay(): Promise<void> {
						const now = await obsidian.quickFilterTogglePosition(base, view, caption);
						const moved = Math.max(Math.abs(now.left - before.left), Math.abs(now.top - before.top));
						assert.ok(
							moved <= 1,
							`The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" has moved by ${Math.round(moved)} pixels, from ${Math.round(before.left)}, ${Math.round(before.top)} to ${Math.round(now.left)}, ${Math.round(now.top)}`,
						);
					},
				};
			},

			/**
			 * The toggle of the quick filter is not in sight as the view stands: the view has it, and it
			 * cannot be pressed where it is without scrolling or looking for it.
			 */
			async shouldHaveOutOfSight(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						!(await obsidian.quickFilterToggleInSight(base, view, caption)),
						`The toggle of the quick filter "${caption}" is in sight in the view "${view}" of the base "${base}"`,
					);
				});
			},

			/**
			 * The control that opens the list of quick filters is in sight and shows how many quick
			 * filters are on in the view: that number is drawn on it, and it says the number where
			 * assistive technology reads what it is called.
			 */
			async shouldShowOnTheListControlThatThisManyAreOn(howMany: number): Promise<void> {
				await eventually(async () => {
					const control = await obsidian.quickFilterListControlIn(base, view);
					const of = `The control of the list of quick filters of the view "${view}" of the base "${base}"`;
					assert.ok(control.inSight, `${of} is not in sight`);
					assert.equal(control.number, howMany, `${of} does not show how many quick filters are on`);
					assert.equal(control.name, `Quick filters: ${howMany} on`, `${of} does not say how many quick filters are on`);
				});
			},

			/** The control that opens the list of quick filters shows no number, and says of itself only what it is. */
			async shouldShowOnTheListControlThatNoneAreOn(): Promise<void> {
				await eventually(async () => {
					const control = await obsidian.quickFilterListControlIn(base, view);
					const of = `The control of the list of quick filters of the view "${view}" of the base "${base}"`;
					assert.equal(control.number, null, `${of} shows a number though no quick filter is on`);
					assert.equal(control.name, 'Quick filters', `${of} says more than what it is though no quick filter is on`);
				});
			},

			/**
			 * The view shows a toggle for each of the quick filters, in this order, and for no other, at once,
			 * and goes on showing them all the while Bases may still save the base.
			 */
			async shouldShowTogglesWithoutAGapFor(...captions: string[]): Promise<void> {
				const check = async (): Promise<void> => {
					assert.deepEqual(
						await obsidian.togglesShownIn(base, view),
						captions,
						`The view "${view}" of the base "${base}" does not show the expected toggles`,
					);
				};
				await eventually(check, AT_ONCE_MS);
				await steadily(check, SAVE_WINDOW_MS);
			},

			/** The view shows a toggle for each of the quick filters, in this order, and for no other. */
			async shouldShowTogglesFor(...captions: string[]): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.togglesShownIn(base, view),
						captions,
						`The view "${view}" of the base "${base}" does not show the expected toggles`,
					);
				});
			},

			/** The toggle of the quick filter is drawn as switched on. */
			async shouldShowAsOn(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.quickFilterShownAsOn(base, view, caption),
						`The view "${view}" of the base "${base}" does not show the quick filter "${caption}" as on`,
					);
				});
			},

			/**
			 * The toggle of the quick filter shows that the keyboard is on it: it has the keyboard, and a
			 * ring is drawn around it, as Obsidian draws around a button a key pressed now would go to.
			 */
			async shouldShowThatTheKeyboardIsOn(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.focusRingShownOnToggle(base, view, caption),
						`The view "${view}" of the base "${base}" does not show that the keyboard is on the toggle of the quick filter "${caption}"`,
					);
				});
			},

			/** The toggle of the quick filter is a pill, with round ends, that holds its caption and no sign besides. */
			async shouldBeDrawnAsAPill(caption: string): Promise<void> {
				await eventually(async () => {
					const look = await obsidian.quickFilterToggleLook(base, view, caption);
					assert.ok(look.pill, `The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" does not have round ends`);
					assert.strictEqual(look.signs, 0, `The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" holds a sign besides its caption`);
				});
			},

			/**
			 * The toggle of the quick filter is filled, as a quick filter that is on is drawn: on is told
			 * from off by more than colour, to someone who cannot tell the colours apart.
			 */
			async shouldBeFilled(caption: string): Promise<void> {
				await eventually(async () => {
					const look = await obsidian.quickFilterToggleLook(base, view, caption);
					assert.ok(look.filled, `The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" is not filled`);
				});
			},

			/** The toggle of the quick filter is only outlined, as a quick filter that is off is drawn: not filled. */
			async shouldBeOutlined(caption: string): Promise<void> {
				await eventually(async () => {
					const look = await obsidian.quickFilterToggleLook(base, view, caption);
					assert.ok(look.outlined && !look.filled, `The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" is not drawn outlined and unfilled (outlined: ${look.outlined}, filled: ${look.filled})`);
				});
			},

			/**
			 * The toggle of the quick filter is drawn as applying: its quick filter is switched on, and
			 * the notes are not known to be narrowed by it yet. It is not drawn as on, and not as disabled.
			 */
			async shouldShowAsApplying(caption: string): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.quickFilterDrawnIn(base, view, caption),
						{ on: false, applying: true, disabled: false },
						`The view "${view}" of the base "${base}" does not show the quick filter "${caption}" as applying and nothing else`,
					);
				});
			},

			/** The toggle of the quick filter is drawn as switched off, and as one that can be switched: not as on, not as applying, not as disabled. */
			async shouldShowAsOff(caption: string): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.quickFilterDrawnIn(base, view, caption),
						{ on: false, applying: false, disabled: false },
						`The view "${view}" of the base "${base}" does not show the quick filter "${caption}" as off`,
					);
				});
			},

			/** The base is open in two panes, and the toggle of the quick filter is drawn as switched on in the one and in the other. */
			async shouldShowAsOnInBothPanes(caption: string): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.quickFilterShownAsOnInEachPaneOf(base, view, caption),
						[true, true],
						`The view "${view}" of the base "${base}" does not show the quick filter "${caption}" as on in both panes`,
					);
				});
			},

			/** The view says, in words that stay on screen, that quick filters are unavailable in it. */
			async shouldSayTheyAreUnavailable(): Promise<void> {
				await eventually(async () => {
					const said = await obsidian.unavailabilitySaidIn(base, view);
					assert.ok(
						said !== null && /unavailable/i.test(said),
						`The view "${view}" of the base "${base}" does not say that quick filters are unavailable; it says ${quoted(said)}`,
					);
				});
			},

			/** The view says nothing about quick filters being unavailable in it. */
			async shouldNotSayTheyAreUnavailable(): Promise<void> {
				await eventually(async () => {
					const said = await obsidian.unavailabilitySaidIn(base, view);
					assert.equal(said, null, `The view "${view}" of the base "${base}" says that quick filters are unavailable`);
				});
			},

			/** The toggle of each of the quick filters is there, and is drawn as one that cannot be switched. */
			async shouldShowAsDisabled(...captions: string[]): Promise<void> {
				await eventually(async () => {
					await checkCaptions(captions, async caption => {
						assert.ok(
							await obsidian.quickFilterShownAsDisabled(base, view, caption),
							`The view "${view}" of the base "${base}" does not show the quick filter "${caption}" as disabled`,
						);
					});
				});
			},

			/**
			 * The toggle of the quick filter can be gone to with the keyboard alone: from where the view
			 * says quick filters are unavailable, key by key, a user who uses no pointer gets to it.
			 */
			async shouldLetKeyboardReach(caption: string): Promise<void> {
				assert.ok(
					await obsidian.reachToggleByKeyboard(base, view, caption),
					`The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" was not reached with the keyboard`,
				);
			},

			/**
			 * The toggle of the quick filter says of itself, to a user who cannot see where it stands, what
			 * the view says about quick filters being unavailable: the same words.
			 */
			async shouldDescribeAsUnavailable(caption: string): Promise<void> {
				await eventually(async () => {
					const said = await obsidian.unavailabilitySaidIn(base, view);
					const described = await obsidian.whatToggleSaysOfItself(base, view, caption);
					assert.ok(said !== null, `The view "${view}" of the base "${base}" does not say that quick filters are unavailable`);
					assert.equal(
						described,
						said,
						`The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}" does not say of itself what the view says`,
					);
				});
			},

			/**
			 * The toggle of the quick filter is drawn as one that cannot be switched, and not as on or as
			 * applying, and says of itself, to a user who cannot see where it stands, that its quick filter
			 * is invalid, and, when asked for, words that match `saying`.
			 */
			async shouldShowAsInvalid(caption: string, { saying }: { saying?: RegExp } = {}): Promise<void> {
				await eventually(async () => {
					const of = `The view "${view}" of the base "${base}"`;
					assert.deepEqual(
						await obsidian.quickFilterDrawnIn(base, view, caption),
						{ on: false, applying: false, disabled: true },
						`${of} does not show the quick filter "${caption}" as one that cannot be switched, and nothing else`,
					);
					const described = await obsidian.whatToggleSaysOfItself(base, view, caption);
					assert.ok(
						described !== null && /\binvalid\b/i.test(described),
						`${of} does not show the quick filter "${caption}" as invalid; its toggle says ${quoted(described)} of itself`,
					);
					assert.ok(
						saying === undefined || saying.test(described),
						`${of} does not say of the quick filter "${caption}" what was expected; its toggle says "${described}" of itself`,
					);
				});
			},

			/**
			 * A user on the keyboard alone, gone to the toggle of the quick filter, is told that it is
			 * invalid, and why, in words that match `why`.
			 */
			async shouldLetKeyboardReadWhyInvalid(caption: string, why: RegExp): Promise<void> {
				const said = await obsidian.whatToggleSaysWhenKeyboardReachesIt(base, view, caption);
				const of = `The toggle of the quick filter "${caption}" in the view "${view}" of the base "${base}", reached with the keyboard,`;
				assert.ok(said !== null && /\binvalid\b/i.test(said), `${of} does not say it is invalid; it says ${quoted(said)}`);
				assert.ok(why.test(said), `${of} does not say why it is invalid; it says "${said}"`);
			},

			/** The toggle of the quick filter is there, and is not drawn as switched on. */
			async shouldNotShowAsOn(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						!(await obsidian.quickFilterShownAsOn(base, view, caption)),
						`The view "${view}" of the base "${base}" shows the quick filter "${caption}" as on`,
					);
				});
			},
		};
	},
};
