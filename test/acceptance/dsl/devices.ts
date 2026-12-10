import assert from 'node:assert/strict';
import { obsidian } from '../drivers';

/** The device Obsidian runs on. A run of the specifications is on one device from start to end. */
export const devices = {
	/** Obsidian runs as on a phone: its mobile interface, at the size of a phone. */
	async shouldBeAPhone(): Promise<void> {
		assert.ok(await obsidian.runsAsOnAPhone(), 'Obsidian does not run as on a phone here');
	},
};
