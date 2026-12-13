import { AssertionError } from 'node:assert';
import { describe, expect, it, vi } from 'vitest';
import { verifyExpectedFailure } from '../acceptance/specs/expected-failure';

const reason = 'Beta is still visible';
const mismatch = (message = reason) => new AssertionError({ message });

describe('an example with a known gap', () => {
	it('should accept only the designated assertion with its exact reason', async () => {
		await expect(verifyExpectedFailure(reason, mark => mark(() => Promise.reject(mismatch())))).resolves.toBeUndefined();
	});

	it('should fail when the example passes unexpectedly', async () => {
		await expect(verifyExpectedFailure(reason, mark => mark(() => Promise.resolve()))).rejects.toThrow('Take the marker off');
	});

	it('should propagate a driver crash and its cause even when the message matches', async () => {
		const crash = new Error(reason, { cause: new Error('session ended') });
		await expect(verifyExpectedFailure(reason, mark => mark(() => Promise.reject(crash)))).rejects.toBe(crash);
	});

	it('should propagate an assertion outside the marked observation even with the same message', async () => {
		const other = mismatch();
		await expect(verifyExpectedFailure(reason, () => Promise.reject(other))).rejects.toBe(other);
	});

	it('should reject a different observation that contains the reason', async () => {
		const other = mismatch(`Unexpected result: ${reason}`);
		await expect(verifyExpectedFailure(reason, mark => mark(() => Promise.reject(other)))).rejects.toBe(other);
	});

	it('should preserve a rejection without an error object', async () => {
		const observe = vi.fn<() => Promise<void>>().mockRejectedValue(undefined);
		await expect(verifyExpectedFailure(reason, mark => mark(observe))).rejects.toBeUndefined();
	});

	it.each(['', '  '])('should reject a blank reason %j', async blank => {
		await expect(verifyExpectedFailure(blank, () => Promise.resolve())).rejects.toThrow('reason');
	});
});
