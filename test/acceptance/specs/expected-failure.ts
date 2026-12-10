/**
 * A specification the product does not meet yet, landed ahead of the code that will meet it.
 *
 * It runs every time. While it fails for the stated reason it is reported as passing, so the
 * suite stays green. It is reported as failing when it passes, or when it fails for another
 * reason: the marker cannot outlive the gap it stands for, and cannot hide a different problem.
 * Take the marker off in the commit that makes the specification pass.
 *
 * @param title what the product should do, as for any specification
 * @param reason a part of the failure message that names why it fails today
 */
export function expectedFailure(title: string, reason: string, specification: () => Promise<void>): void {
	it(`${title} [expected failure: ${reason}]`, async () => {
		let failure: Error | undefined;
		try {
			await specification();
		} catch (caught) {
			failure = caught instanceof Error ? caught : new Error('The specification failed without an error that says why.', { cause: caught });
		}

		if (!failure) {
			throw new Error(`This specification is marked as an expected failure, but it passes. Take the marker off: ${title}`);
		}
		if (!failure.message.includes(reason)) {
			throw new Error(
				`This specification is expected to fail because "${reason}", but it failed for another reason: ${failure.message}`,
				{ cause: failure },
			);
		}
	});
}
