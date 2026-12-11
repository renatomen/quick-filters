import { obsidian } from '../drivers';

/** The vault Obsidian has open. The specifications of one file share it. */
export const vault = {
	/** Takes every note and every base out of the vault, so that what follows finds only what it makes itself. */
	async empty(): Promise<void> {
		await obsidian.emptyVault();
	},

	/**
	 * Turns on a CSS snippet of the vault that hides the toolbar of every base, the bar at the top of
	 * a base, and the row under it: where its views show their quick filters. Everything else is drawn as before.
	 */
	async hideTheToolbarOfEveryBase(): Promise<void> {
		await obsidian.hideToolbarsOfBases();
	},

	/** Turns that snippet off, when it is on: the toolbar of every base is drawn as Obsidian draws it. */
	async showTheToolbarOfEveryBaseAgain(): Promise<void> {
		await obsidian.showToolbarsOfBasesAgain();
	},
};
