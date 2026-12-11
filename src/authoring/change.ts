import type { App, TFile } from 'obsidian';
import type { BaseInMemory } from '../bases/locator';
import type { Changed } from '../definitions/changes';

/** A base, as an authoring action gets at it. */
export interface BaseToChange {
	app: App;
	file: TFile;
	/** The base as Bases holds it in memory in every live place that shows it, which Bases alone saves to the file. */
	inMemory: BaseInMemory;
}

/**
 * Why a base was left as it is, on grounds that are the same for every action: `not-open`, no live
 * place shows it any more; `not-saved`, Bases did not save the change to its file.
 */
export type NotChanged = 'not-open' | 'not-saved';

/** What is said of each of those reasons, after the words that say nothing was done. */
export const WHY_NOT_CHANGED: Record<NotChanged, string> = {
	'not-open': 'this base is no longer open.',
	'not-saved': 'Bases did not save the change to this base. Try again.',
};

/**
 * Reads the base as Bases holds it in memory where it is shown: what an action shows and asks about
 * before it changes the base. Refused when no live place shows it.
 */
export function readInMemory({ inMemory }: BaseToChange): { base: unknown } | { refused: 'not-open' } {
	const base = inMemory.read();
	return base === null ? { refused: 'not-open' } : { base };
}

/**
 * Changes a base for an authoring action through the base Bases holds in memory: in every live place
 * that shows it, as `how` says of the base held there, then saved by Bases and read back from the
 * file. Answers with what `how` made of the base, or with why the base was left as it is.
 */
export function changeInMemory<Made extends Changed, Reason extends string>(
	{ inMemory }: BaseToChange,
	how: (base: unknown) => Made | { refused: Reason },
): Promise<Made | { refused: Reason | NotChanged }> {
	return inMemory.change(how);
}
