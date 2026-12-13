import { describe, expect, it } from 'vitest';
import { ChoiceQueue } from '../../src/ui/choice-queue';

describe('Changes made from an open list', () => {
	it('should stop queued changes after an unconfirmed removal and accept a fresh attempt', async () => {
		const queue = new ChoiceQueue();
		const attempts: string[] = [];
		const remove = (caption: string, confirmed: boolean) => queue.run(async () => {
			attempts.push(caption);
			return confirmed;
		});

		await Promise.all([remove('High', false), remove('Medium', true), remove('Low', true)]);
		expect(attempts).toEqual(['High']);

		await remove('Medium', true);
		expect(attempts).toEqual(['High', 'Medium']);
	});

	it('should skip a queued change when the earlier save throws', async () => {
		const queue = new ChoiceQueue();
		const first = queue.run(async () => { throw new Error('Save failed'); });
		let attempted = false;
		const next = queue.run(async () => {
			attempted = true;
			return true;
		});

		await expect(first).rejects.toThrow('Save failed');
		await next;
		expect(attempted).toBe(false);
	});
});
