import assert from 'node:assert/strict';
import { obsidian } from '../drivers';
import { steadily } from './steadily';

/**
 * How long after a step the data quick filters sync is watched for a change. Obsidian and Bases
 * save what they hold about two seconds after a change; a plugin that saved its data on a switch
 * would have done so within twice that time.
 */
const SAVE_WINDOW_MS = 4000;

/** The device Obsidian runs on. A run of the specifications is on one device from start to end. */
export const devices = {
	/**
	 * What quick filters keep in the vault for every device, which goes wherever the vault is synced
	 * to: remembered as it is on disk right now, byte for byte, or as not being there at all.
	 */
	async whatQuickFiltersSyncRememberedAsItIs() {
		const describe = (data: Buffer | null) => (data ? `this, in ${data.length} bytes:\n${data.toString()}` : 'nothing');
		const read = async () => {
			const data = await obsidian.bytesOfSyncedData();
			return data && Buffer.from(data);
		};
		const before = await read();
		return {
			/** It holds the very bytes it held when it was remembered, or is still not there, and stays so for as long as it could still be about to be saved. */
			async shouldBeExactlyAsItWas(): Promise<void> {
				await steadily(async () => {
					const now = await read();
					assert.ok(
						before && now ? now.equals(before) : before === now,
						`What quick filters sync between devices is not exactly as it was.\nIt was ${describe(before)}\nIt is ${describe(now)}`,
					);
				}, SAVE_WINDOW_MS);
			},
		};
	},

	/** Has this device remember no switch of any view, as a device the vault was never opened on. */
	async rememberNoSwitches(): Promise<void> {
		await obsidian.forgetSwitches();
	},

	/**
	 * Quits Obsidian and starts it again on this device, with the same vault. What the device keeps
	 * for the vault is still there afterwards; what Obsidian only held while it ran is not.
	 */
	async restartObsidian(): Promise<void> {
		await obsidian.restartObsidian();
	},

	/**
	 * Has Obsidian draw the toolbar of every base as before, but marked in a way quick filters do not
	 * know, as a release of Obsidian that changed how its toolbar is marked would: quick filters cannot
	 * find the toolbar, though it is there and drawn.
	 */
	async runAReleaseThatMarksTheToolbarOfBasesOtherwise(): Promise<void> {
		await obsidian.markToolbarsOfBasesOtherwise();
	},

	/** Has Obsidian mark the toolbar of every base as the release the run started with does. */
	async runTheReleaseOfTheRunAgain(): Promise<void> {
		await obsidian.markToolbarsOfBasesAsBefore();
	},

	/** Obsidian runs as on a phone: its mobile interface, at the size of a phone. */
	async shouldBeAPhone(): Promise<void> {
		assert.ok(await obsidian.runsAsOnAPhone(), 'Obsidian does not run as on a phone here');
	},

	/** Obsidian runs as on a tablet: its mobile interface, at the size of a tablet. */
	async shouldBeATablet(): Promise<void> {
		assert.ok(await obsidian.runsAsOnATablet(), 'Obsidian does not run as on a tablet here');
	},
};
