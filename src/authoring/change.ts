import { parseYaml, stringifyYaml, type App, type TFile } from 'obsidian';
import type { BaseInMemory } from '../bases/locator';
import { changeBase, type Changed, type Yaml } from '../definitions/writer';

/** Obsidian's own reading and writing of YAML, which is how Bases reads and writes a base. */
const YAML: Yaml = { parse: (text) => parseYaml(text), stringify: (value) => stringifyYaml(value) };

/** The file of a base, as an authoring action gets at it. */
export interface BaseToChange {
	app: App;
	file: TFile;
	/**
	 * Waits until Bases holds no change of the base that it has not written to the file, for a
	 * bounded time. Answers whether that came about: when it did not, the file is not what the user
	 * sees, and what is written to it now would be written over by Bases.
	 */
	settled: () => Promise<boolean>;
	/** The base as Bases holds it in memory in every live place that shows it, which Bases alone saves to the file. */
	inMemory: BaseInMemory;
}

/** How long Bases is waited for to write a change of its own to the file of a base, which it does about two seconds after the change. */
const SETTLING_MS = 5000;

/** How often it is looked whether Bases has written it, meanwhile. */
const LOOK_AGAIN_MS = 100;

/**
 * Waits until Bases holds no change of a base that it has not written to the file, as `unsaved`
 * tells, for a bounded time. Answers whether that came about.
 */
export async function settle(unsaved: () => boolean): Promise<boolean> {
	for (let waited = 0; unsaved(); waited += LOOK_AGAIN_MS) {
		if (waited >= SETTLING_MS) {
			return false;
		}
		await new Promise((resolve) => window.setTimeout(resolve, LOOK_AGAIN_MS));
	}
	return true;
}

/**
 * Why the file of a base was left as it is, on grounds that are the same for every action:
 * `unreadable`, what the file holds cannot be read as a base; `unsaved`, Bases holds a change of
 * the base that it did not write to the file in time.
 */
export type NotChanged = 'unreadable' | 'unsaved';

/**
 * Why a base was left as it is when an action changes it through the base in memory: `not-open`, no
 * live place shows it any more; `not-saved`, Bases did not save the change to its file.
 */
export type NotChangedInMemory = 'not-open' | 'not-saved';

/** What is said of each of those reasons, after the words that say nothing was done. */
export const WHY_NOT_CHANGED: Record<NotChanged | NotChangedInMemory, string> = {
	unreadable: 'the file of this base cannot be read.',
	unsaved: 'Bases has not saved its own change to this base yet. Try again in a moment.',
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
): Promise<Made | { refused: Reason | NotChangedInMemory }> {
	return inMemory.change(how);
}

/**
 * Reads what the file of a base holds, parsed, once Bases has written what it holds of the base:
 * what an action shows and asks about before it changes the file. Refused as `change` is.
 */
export async function read({ app, file, settled }: BaseToChange): Promise<{ base: unknown } | { refused: NotChanged }> {
	if (!(await settled())) {
		return { refused: 'unsaved' };
	}
	try {
		return { base: YAML.parse(await app.vault.cachedRead(file)) };
	} catch {
		return { refused: 'unreadable' };
	}
}

/**
 * Changes the file of a base for an authoring action, through the one writer of base files: once
 * Bases has written what it holds of the base, the file is read, changed as `how` says, and
 * written, once. Answers with what `how` made of the base, or with why the file was left as it is.
 */
export async function change<Made extends Changed, Reason extends string>(
	{ app, file, settled }: BaseToChange,
	how: (base: unknown) => Made | { refused: Reason },
): Promise<Made | { refused: Reason | NotChanged }> {
	if (!(await settled())) {
		return { refused: 'unsaved' };
	}
	return changeBase(app.vault, YAML, file, how);
}
