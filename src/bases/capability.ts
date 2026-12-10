import type { BasesResults } from './internals';

/**
 * How a view stands with narrowing, as the rest of the plugin is told it. Nothing else about
 * Bases leaves this folder with it.
 *
 * - `available`: the view was seen to draw its notes with none among them that fails what it was
 *   asked to narrow by.
 * - `unavailable`: there is evidence that narrowing does not take effect in the view. The view
 *   shows all its notes, as Bases makes them.
 *
 * A view is told to be unavailable on evidence only. That Bases has not drawn it yet is none.
 */
export type ViewState = 'available' | 'unavailable';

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
