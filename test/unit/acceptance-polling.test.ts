import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { eventually } from '../acceptance/dsl/eventually';
import { steadily } from '../acceptance/dsl/steadily';

vi.mock('node:timers/promises', () => ({
	setTimeout: (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
}));

describe('waiting for Obsidian', () => {
	beforeEach(() => {
		vi.useFakeTimers({ now: 0 });
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it('should retry until the first success, even if the interval crosses the deadline', async () => {
		const check = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('pending')).mockResolvedValue(undefined);
		const done = eventually(check, 50, 100);
		await vi.advanceTimersByTimeAsync(99);
		expect(check).toHaveBeenCalledTimes(1);
		await vi.advanceTimersByTimeAsync(1);
		await done;
		expect(check).toHaveBeenCalledTimes(2);
	});

	it('should report the last mismatch at the deadline', async () => {
		const last = new Error('still pending');
		const check = vi.fn<() => Promise<void>>().mockRejectedValueOnce(new Error('first')).mockRejectedValue(last);
		const done = expect(eventually(check, 200)).rejects.toBe(last);
		await vi.advanceTimersByTimeAsync(200);
		await done;
		expect(check).toHaveBeenCalledTimes(3);
	});

	it('should stop on the first failure during the stability window', async () => {
		const first = new Error('changed');
		const check = vi.fn<() => Promise<void>>().mockResolvedValueOnce(undefined).mockRejectedValue(first);
		const done = expect(steadily(check, 500)).rejects.toBe(first);
		await vi.advanceTimersByTimeAsync(500);
		await done;
		expect(check).toHaveBeenCalledTimes(2);
	});

	it('should finish each observation before starting the next interval', async () => {
		const starts: number[] = [];
		const done = steadily(async () => {
			starts.push(Date.now());
			await new Promise<void>(resolve => setTimeout(resolve, 150));
		}, 400);
		await vi.advanceTimersByTimeAsync(400);
		await done;
		expect(starts).toEqual([0, 250]);
	});
});
