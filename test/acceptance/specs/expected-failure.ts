import { AssertionError } from 'node:assert';

type Observation = () => Promise<void>;
type Specification = (mark: (observation: Observation) => Promise<void>) => Promise<void>;

/** Mark just the failing assertion. Earlier steps can fail with the same words. */
export async function verifyExpectedFailure(reason: string, specification: Specification): Promise<void> {
	if (!reason.trim()) throw new TypeError('An expected failure needs a nonempty reason.');

	let expected: AssertionError | undefined;
	async function mark(observation: Observation): Promise<void> {
		try {
			await observation();
		} catch (error) {
			if (error instanceof AssertionError && error.message === reason) expected = error;
			throw error;
		}
	}

	try {
		await specification(mark);
	} catch (error) {
		if (expected && error === expected) return;
		throw error;
	}
	throw new Error('This marked example passes. Take the marker off.');
}

/** Run every time and remove the marker in the increment that makes the assertion pass. */
export function expectedFailure(title: string, reason: string, specification: Specification): void {
	it(`${title} [expected failure: ${reason}]`, () => verifyExpectedFailure(reason, specification));
}
