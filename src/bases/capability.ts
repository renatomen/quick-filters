import type { BasesEntry, BasesResults } from './internals';

/**
 * How a view stands with narrowing, as the rest of the plugin knows it. Nothing else about
 * Bases leaves this folder with it.
 *
 * - `pending`: the view was asked to narrow, and Bases has not drawn it since. Nothing is known
 *   yet: Bases draws a view in its own time, and a view in a tab behind another only once that tab
 *   is shown. What the view shows is what Bases last drew. A view is pending from the moment it is
 *   asked until it is told to be one of the other two.
 * - `available`: the view was seen to draw its notes with none among them that fails what it was
 *   asked to narrow by.
 * - `unavailable`: there is evidence that narrowing does not take effect in the view. The view
 *   shows all its notes, as Bases makes them.
 *
 * A view is told to be unavailable on evidence only, of one of the two kinds below. That Bases has
 * not drawn it yet is none: such a view stays pending.
 */
export type ViewState = 'pending' | 'available' | 'unavailable';

/**
 * Puts a step where Bases takes the entries out of the results of a place, and tells whether it
 * is there afterwards. Results that keep the step they have, or hand out another than the one
 * they were given, cannot be narrowed: that is evidence, found without waiting for anything.
 */
export function takesStep(results: BasesResults, step: BasesResults['values']): boolean {
	try {
		results.values = step;
	} catch {
		// Told by what the results hold now, like results that refuse without saying so.
	}
	return results.values === step;
}

/**
 * Whether a drawing of a view that was asked to narrow shows it narrowed. `kept` is the entries that
 * passed when the narrowing step last ran with what was asked, absent when it has not run since;
 * `shown` is the entries the view was given to draw.
 *
 * Bases takes the entries out of the results each time it works out what to show, right before the
 * view draws. So a drawing that comes without the step having run, or that holds an entry that did
 * not pass, is evidence that narrowing does not take effect: Bases takes its entries another way,
 * or something between the step and the view puts entries back. A view may draw fewer entries than
 * passed: Bases goes on to search them and to cut them to the limit of the view.
 */
export function sawNarrowed(kept: ReadonlySet<BasesEntry> | undefined, shown: BasesEntry[]): boolean {
	return kept !== undefined && shown.every((entry) => kept.has(entry));
}
