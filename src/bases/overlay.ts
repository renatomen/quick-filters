import type { EntryTest } from './evaluator';
import type { BasesController, BasesEntry, BasesResults } from './internals';
import { stopWatchingDrawing, watchDrawing } from './render-signal';

type TakeEntries = BasesResults['values'];

/** What narrows one place: the wrapper put on the results of its controller, and the tests an entry must pass right now. */
interface Overlay {
	tests: EntryTest[];
	/** The entries that passed, the last time the wrapper ran with the tests of now; absent until it has. */
	kept?: Set<BasesEntry>;
	/** To be called once the view is seen to hold no entry but ones that passed the tests of now. */
	whenNarrowed?: () => void;
	wrapper: TakeEntries;
	/** What the results themselves held in the wrapper's place, when they held anything: another plugin's wrapper. */
	replaced?: TakeEntries;
}

const overlays = new WeakMap<BasesController, Overlay>();

/**
 * Narrows the view of a place to the entries that pass every test, in memory: nothing is written.
 * With no tests the view shows what Bases gives it.
 *
 * The narrowing sits where Bases takes the entries out of the results of a place, each time it
 * works out what to show. Everything Bases makes of them comes after: its count of results, its
 * search box, sorting, the limit, groups and summaries. The step that applies the search box comes
 * too late for the count. The results of a controller are wrapped the first time it is narrowed.
 *
 * That the wrapper ran does not show the view is narrowed: something else may sit on the same
 * step, or between it and the view. So `whenNarrowed` is called only once the view has drawn,
 * after the wrapper ran with these tests, and every entry it was given is one that passed them.
 */
export function narrow(controller: BasesController, tests: EntryTest[], whenNarrowed?: () => void): void {
	const overlay = overlays.get(controller) ?? (tests.length > 0 ? wrap(controller) : undefined);
	if (!overlay || (overlay.tests.length === 0 && tests.length === 0)) {
		return;
	}
	overlay.tests = tests;
	delete overlay.kept;
	if (tests.length > 0 && whenNarrowed) {
		overlay.whenNarrowed = whenNarrowed;
		watchDrawing(controller, (shown) => confirm(overlay, shown));
	} else {
		delete overlay.whenNarrowed;
	}
	controller.requestNotifyView();
}

/** Called each time the view of a narrowed place has drawn: tells, once, when it is seen to be narrowed. */
function confirm(overlay: Overlay, shown: BasesEntry[]): void {
	const { kept, whenNarrowed } = overlay;
	if (kept && whenNarrowed && shown.every((entry) => kept.has(entry))) {
		delete overlay.whenNarrowed;
		whenNarrowed();
	}
}

/** Leaves a place as Bases made it: the view is no longer narrowed, and the wrapper is taken off. */
export function release(controller: BasesController): void {
	const overlay = overlays.get(controller);
	if (!overlay) {
		return;
	}
	overlays.delete(controller);
	stopWatchingDrawing(controller);
	// Under a wrapper another plugin put on top, this one stays, and passes every entry through.
	overlay.tests = [];
	delete overlay.kept;
	delete overlay.whenNarrowed;
	const { results } = controller;
	if (results.values === overlay.wrapper) {
		if (overlay.replaced) {
			results.values = overlay.replaced;
		} else {
			delete (results as Partial<BasesResults>).values;
		}
	}
	controller.requestNotifyView();
}

function wrap(controller: BasesController): Overlay {
	const { results } = controller;
	const original = results.values;
	const overlay: Overlay = {
		tests: [],
		wrapper() {
			const { tests } = overlay;
			if (tests.length === 0) {
				return original.call(results);
			}
			const kept = Array.from(original.call(results)).filter((entry) => tests.every((test) => test(entry)));
			overlay.kept = new Set(kept);
			return kept.values();
		},
	};
	if (Object.prototype.hasOwnProperty.call(results, 'values')) {
		overlay.replaced = original;
	}
	results.values = overlay.wrapper;
	overlays.set(controller, overlay);
	return overlay;
}
