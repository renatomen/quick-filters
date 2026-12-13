import { setTimeout as pause } from 'node:timers/promises';

/**
 * Repeats a check until it passes or the time runs out, then reports the last failure.
 * Every assertion about what Obsidian shows goes through this: the app settles in its
 * own time, so a specification polls for the outcome and never waits a fixed time.
 */
export async function eventually(check: () => Promise<void>, timeoutMs = 5000, intervalMs = 100): Promise<void> {
	const deadline = Date.now() + timeoutMs;
	async function attempt(): Promise<void> {
		try {
			await check();
		} catch (error) {
			if (Date.now() >= deadline) {
				throw error;
			}
			await pause(intervalMs);
			return attempt();
		}
	}
	return attempt();
}
