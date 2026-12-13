import { setTimeout as pause } from 'node:timers/promises';

/**
 * Repeats a check for a whole stretch of time and reports the first failure. It is the
 * counterpart of `eventually`, for something that must not happen: the app may act in its own
 * time, so one look right after a step proves nothing. The check is watched for as long as the
 * app could still act, and no longer.
 */
export async function steadily(check: () => Promise<void>, forMs: number, intervalMs = 100): Promise<void> {
	const end = Date.now() + forMs;
	async function observe(): Promise<void> {
		await check();
		if (Date.now() >= end) {
			return;
		}
		await pause(intervalMs);
		return observe();
	}
	return observe();
}
