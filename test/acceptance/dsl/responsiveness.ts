import assert from 'node:assert/strict';
import { obsidian } from '../drivers';

/** How long a user waits for Obsidian, and whether Obsidian keeps reacting meanwhile. */
export const responsiveness = {
	/** Starts timing what follows, from the side of the user. */
	startTiming() {
		const started = Date.now();
		return {
			/** What was timed is over, and took less than the budget. */
			shouldHaveTakenLessThan(budgetMs: number, what: string): void {
				const took = Date.now() - started;
				assert.ok(took < budgetMs, `${what} took ${took} ms; the budget is ${budgetMs} ms`);
			},
		};
	},

	/** Starts watching for freezes: stretches of time in which Obsidian does not react to its user. */
	async watchForFreezes() {
		await obsidian.watchFreezes();
		return {
			/** Since the watch started, Obsidian never stopped reacting for as long as the budget. */
			async shouldNotHaveLastedAsLongAs(budgetMs: number): Promise<void> {
				const longest = Math.round(await obsidian.longestFreeze());
				assert.ok(longest < budgetMs, `Obsidian froze for ${longest} ms; the budget is ${budgetMs} ms`);
			},
		};
	},
};
