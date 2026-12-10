import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import { eventually } from './eventually';

export const quickFilters = {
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
				`Obsidian does not show one notice that says quick filters are unavailable; it shows ${notices.length === 0 ? 'none' : notices.map((notice) => `"${notice}"`).join(', ')}`,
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
			/** Switches the quick filter on with its toggle in the view, the way a user does. */
			async switchOn(caption: string): Promise<void> {
				await obsidian.switchOnQuickFilter(base, view, caption);
			},

			/** Switches the quick filter off with its toggle in the view, the way a user does. */
			async switchOff(caption: string): Promise<void> {
				await obsidian.switchOffQuickFilter(base, view, caption);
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
			 * Whoever looks for quick filters in the view is offered these, in this order, and no other.
			 * A toggle is the only way to find a quick filter in a view so far, so this reads the toggles:
			 * a quick filter the view offers without pinning it cannot be found there yet.
			 */
			async shouldOffer(...captions: string[]): Promise<void> {
				await eventually(async () => {
					assert.deepEqual(
						await obsidian.togglesShownIn(base, view),
						captions,
						`The view "${view}" of the base "${base}" does not offer the expected quick filters`,
					);
				});
			},

			/**
			 * The view keeps a place for quick filters in its toolbar, whether or not it has any to show
			 * there. A place that holds nothing takes no room, and nothing of it can be seen.
			 */
			async shouldKeepAPlaceForThem(): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.placeForQuickFiltersKeptIn(base, view),
						`The view "${view}" of the base "${base}" keeps no place for quick filters in its toolbar`,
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

			/**
			 * The toggle of the quick filter carries the mark of a quick filter that is on: a sign drawn
			 * with its caption, which tells on from off to someone who cannot tell the colours apart.
			 */
			async shouldCarryTheMarkOfOn(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						await obsidian.quickFilterMarkedAsOn(base, view, caption),
						`The view "${view}" of the base "${base}" does not mark the quick filter "${caption}" as on with more than colour`,
					);
				});
			},

			/** The toggle of the quick filter is there, and does not carry the mark of a quick filter that is on. */
			async shouldNotCarryTheMarkOfOn(caption: string): Promise<void> {
				await eventually(async () => {
					assert.ok(
						!(await obsidian.quickFilterMarkedAsOn(base, view, caption)),
						`The view "${view}" of the base "${base}" marks the quick filter "${caption}" as on`,
					);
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
						`The view "${view}" of the base "${base}" does not say that quick filters are unavailable; it says ${said === null ? 'nothing' : `"${said}"`}`,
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
					for (const caption of captions) {
						assert.ok(
							await obsidian.quickFilterShownAsDisabled(base, view, caption),
							`The view "${view}" of the base "${base}" does not show the quick filter "${caption}" as disabled`,
						);
					}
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
