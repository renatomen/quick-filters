import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import { eventually } from './eventually';

export const quickFilters = {
	async shouldHaveLoadedWithoutErrors(): Promise<void> {
		const problems = await obsidian.pluginLoadProblems();
		assert.deepEqual(problems, [], 'Quick filters did not load cleanly');
	},

	/** Runs the rest of the specifications as on a device that does not have quick filters. */
	async switchOff(): Promise<void> {
		await obsidian.switchOffQuickFilters();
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
