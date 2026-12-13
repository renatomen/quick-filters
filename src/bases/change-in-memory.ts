import { parseYaml, type App, type TFile } from 'obsidian';
import type { BasesController, BasesQueryClass, BasesTabView, BasesViewEntry } from './internals';
import { textOfWrittenBase } from './written-blocks';

/**
 * Changing a base through the base Bases holds in memory in each place that shows it, and letting
 * Bases save it (KTD8). The plugin writes no file: it changes, in place, the parts of the base quick
 * filters own (the section of quick filters, a view's filter of its own and its choices), in every
 * live place of the base, so that whichever place saves next carries the change; then it has one
 * place save at once where it can, and reads the file back. How Bases saves, and the conditions this
 * follows, are in the build log (findings of 2026-12-12 on U31.2).
 */

/**
 * Why a base was not changed, on grounds that are the same for every action: `not-open`, no live
 * place shows the base any more; `not-saved`, the file does not hold the change once Bases had time
 * to save it, as when the file changed on disk meanwhile and the place that was to save dropped it.
 */
export type NotChanged = 'not-open' | 'not-saved';

/** What a change makes of a base: the base as it is to be, with whatever else the change has to tell. */
export interface Changed {
	base: unknown;
}

/** Where Bases saves a base: its file, or, for a base written in a note, the block of the note it is written in (counted from 0). */
export interface SavedTo {
	file: TFile;
	block: number | null;
}

/**
 * How long the file is watched for the change, after the place that saves was asked to: an embed saves
 * after 1 s; a base written in a note 0.1 s after in reading view, and in live preview with the note,
 * which its editor saves about 2 s after.
 */
const SAVED_WITHIN_MS = 4000;

/** How often the file is read meanwhile. */
const LOOK_AGAIN_MS = 50;

/** The whole base a place holds, as the plain data Bases saves to its file; null when it holds none. */
export function wholeBaseOf(controller: BasesController): unknown {
	const { query } = controller;
	if (!query) {
		return null;
	}
	try {
		// Read from the text Bases would save: nothing of the narrowing is in it, which sits on the results.
		const base: unknown = parseYaml(query.toString());
		return base ?? {};
	} catch {
		return null;
	}
}

/** The view of a tab that runs a place, when a tab runs it. */
export function tabOf(app: App, controller: BasesController): BasesTabView | undefined {
	return app.workspace
		.getLeavesOfType(BASE_TAB)
		.map((leaf) => leaf.view as BasesTabView)
		.find((view) => view.controller === controller);
}

/** What Obsidian calls the kind of tab that shows a base. */
const BASE_TAB = 'bases';

/**
 * Changes a base in every live place that shows it, as `how` says of the base the place that saves
 * holds: in place, the same objects Bases holds, never another object in their place, since what saves
 * an embed holds the object it was made with. That place saves at once where it can (a tab); every
 * other place is drawn anew from what it now holds, without saving. Then the file is read back until it
 * holds the change, for a bounded time. Answers with what `how` made, or with why nothing was changed.
 *
 * `places` are the live places of the base; the first is the one that saves.
 */
export async function changeInEveryPlace<Made extends Changed, Reason extends string>(
	app: App,
	savedTo: SavedTo,
	places: BasesController[],
	how: (base: unknown) => Made | { refused: Reason },
): Promise<Made | { refused: Reason | NotChanged }> {
	const [saver] = places;
	const before = saver ? wholeBaseOf(saver) : null;
	if (!saver?.query || before === null) {
		return { refused: 'not-open' };
	}
	const made = how(before);
	if ('refused' in made) {
		return made;
	}
	for (const place of places) {
		changeInPlace(place, before, made.base);
	}
	// What the file is to hold is the base as Bases writes it now: Bases writes some things its own way, an empty group of conditions as none.
	const after = wholeBaseOf(saver);
	const tab = tabOf(app, saver);
	if (!tab) {
		saver.query.save();
	}
	for (const place of places) {
		if ((place !== saver || tab) && place.query) {
			// Drawn anew from what it holds, as Bases does after a change made there, with nothing written.
			place.setQuery(place.query);
		}
	}
	// A tab is written at once by its own save, and the file is read once it is written. Saving through
	// the base would also leave the tab's write of two seconds later armed, even once flushed, and that
	// write puts the file in Bases' own form again if anything else writes it meanwhile.
	await tab?.save();
	return (await savedWithin(app, savedTo, before, after)) ? made : { refused: 'not-saved' };
}

/**
 * Whether the file of a base comes to hold the change from `before` to `after`, read back for a bounded
 * time: for a base written in a note, the block it is written in, and nothing else of the note.
 */
async function savedWithin(app: App, { file, block }: SavedTo, before: unknown, after: unknown): Promise<boolean> {
	async function check(remaining: number): Promise<boolean> {
		try {
			const text = await app.vault.read(file);
			const saved = block === null ? text : textOfWrittenBase(text, block);
			if (saved !== null && holdsChange(parseYaml(saved), before, after)) {
				return true;
			}
		} catch {
			// A file that cannot be read holds no change; it may be read again in a moment.
		}
		if (remaining <= 0) {
			return false;
		}
		await new Promise((resolve) => window.setTimeout(resolve, LOOK_AGAIN_MS));
		return check(remaining - LOOK_AGAIN_MS);
	}
	return check(SAVED_WITHIN_MS);
}

/**
 * Makes in the base a place holds, in place, what changed from `before` to `after` in the parts of a
 * base quick filters own: the section of quick filters, and each view's filter of its own and its
 * choices, each set to what `after` holds, or taken out where `after` holds none. A view is found by
 * its name; one the place does not have is left. Nothing is saved.
 */
function changeInPlace(controller: BasesController, before: unknown, after: unknown): void {
	const { query } = controller;
	if (!query) {
		return;
	}
	const [was, is] = [mapOf(before) ?? {}, mapOf(after) ?? {}];
	if (!sameData(was.quickFilters, is.quickFilters)) {
		setOrTakeOut(query.unrecognizedData as Record<string, unknown>, 'quickFilters', is.quickFilters);
	}
	const entries = query.views as unknown as BasesViewEntry[];
	for (const view of listOf(is.views) ?? []) {
		const entry = mapOf(view);
		const name = entry?.name;
		const config = entries.find((one) => one.name === name);
		if (!entry || !config) {
			continue;
		}
		const old = viewNamed(was, name);
		if (!sameData(old?.filters, entry.filters)) {
			if (entry.filters === undefined) {
				delete config.filters;
			} else {
				const Query = query.constructor as unknown as BasesQueryClass;
				config.filters = Query.parse({ filters: structuredClone(entry.filters) as string | Record<string, unknown> }).filters;
			}
		}
		if (!sameData(old?.quickFilters, entry.quickFilters)) {
			config.data ??= {};
			setOrTakeOut(config.data, 'quickFilters', entry.quickFilters);
		}
	}
}

/**
 * Whether a base read back from its file holds the change from `before` to `after`: in each part of
 * the base quick filters own that the change touched, what `after` holds. The rest is not looked at:
 * Bases may have saved a change of its own with it, as it does with a change made in its interface.
 */
export function holdsChange(saved: unknown, before: unknown, after: unknown): boolean {
	const [was, is, now] = [mapOf(before) ?? {}, mapOf(after) ?? {}, mapOf(saved) ?? {}];
	if (!sameData(was.quickFilters, is.quickFilters) && !sameData(now.quickFilters, is.quickFilters)) {
		return false;
	}
	return (listOf(is.views) ?? []).every((view) => {
		const entry = mapOf(view);
		if (!entry) {
			return true;
		}
		const old = viewNamed(was, entry.name);
		const held = viewNamed(now, entry.name);
		return (['filters', 'quickFilters'] as const).every((key) => sameData(old?.[key], entry[key]) || sameData(held?.[key], entry[key]));
	});
}

/** The entry of the first view a base lists under a name, when it lists one. */
function viewNamed(base: Record<string, unknown>, name: unknown): Record<string, unknown> | undefined {
	return (listOf(base.views) ?? []).map(mapOf).find((entry) => entry?.name === name);
}

/** Sets a key of a map to a copy of a value, or takes it out when there is none. */
function setOrTakeOut(map: Record<string, unknown>, key: string, value: unknown): void {
	if (value === undefined) {
		delete map[key];
	} else {
		map[key] = structuredClone(value);
	}
}

/** Whether two values read from a base hold the same, the order of the keys of a map aside. */
function sameData(one: unknown, other: unknown): boolean {
	return JSON.stringify(canonical(one)) === JSON.stringify(canonical(other));
}

/** A value with the keys of every map in it in one order. */
function canonical(value: unknown): unknown {
	const list = listOf(value);
	if (list) {
		return list.map(canonical);
	}
	const map = mapOf(value);
	return map ? Object.fromEntries(Object.keys(map).sort(compareKeys).map((key) => [key, canonical(map[key])])) : value;
}

/** Keep distinct Unicode keys in a stable order independent of the user's locale. */
function compareKeys(left: string, right: string): number {
	if (left === right) {
		return 0;
	}
	return left < right ? -1 : 1;
}

function mapOf(value: unknown): Record<string, unknown> | undefined {
	return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : undefined;
}

function listOf(value: unknown): unknown[] | undefined {
	return Array.isArray(value) ? (value as unknown[]) : undefined;
}
