import { obsidian } from '../drivers';

/** The vault Obsidian has open. The specifications of one file share it. */
export const vault = {
	/** Takes every note and every base out of the vault, so that what follows finds only what it makes itself. */
	async empty(): Promise<void> {
		await obsidian.emptyVault();
	},
};
