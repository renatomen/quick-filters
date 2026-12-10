import assert from 'node:assert/strict';
import { obsidian } from '../drivers';

/** The device Obsidian runs on. A run of the specifications is on one device from start to end. */
export const devices = {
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

	/** Obsidian runs as on a phone: its mobile interface, at the size of a phone. */
	async shouldBeAPhone(): Promise<void> {
		assert.ok(await obsidian.runsAsOnAPhone(), 'Obsidian does not run as on a phone here');
	},
};
