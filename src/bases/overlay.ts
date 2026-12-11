import { keepColumnsOf, stopKeepingColumnsOf } from './board';
import { sawNarrowed, takesStep, type ViewState } from './capability';
import type { EntryTest } from './evaluator';
import type { BasesController, BasesEntry, BasesResults } from './internals';
import { stopWatchingDrawing, watchDrawing } from './render-signal';

type TakeEntries = BasesResults['values'];

/** What narrows one place: the tests an entry must pass right now, and the step put on the results of its controller. */
interface Overlay {
	tests: EntryTest[];
	/** The entries that passed, the last time the step ran with the tests of now; absent until it has. */
	kept?: Set<BasesEntry>;
	/**
	 * To be told how the view stands with the tests of now, at each drawing; absent while nothing is
	 * asked, and from the drawing on that showed the view not narrowed.
	 */
	tell?: (state: ViewState) => void;
	/** To be told when one of the tests of now throws for an entry; absent while nothing is asked. */
	failed?: () => void;
	/** The step that narrows, once it is in place on the results; absent while they do not take it. */
	step?: TakeEntries;
	/** What the results themselves held in the step's place, when they held anything: another plugin's step. */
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
 * too late for the count. A step is put on the results of a controller the first time it is narrowed.
 *
 * `tell` is told how the view stands with this narrowing, once that is known:
 *
 * - `unavailable`, at once, when the results do not take the step. The view is left as Bases makes
 *   it. The step is tried again each time the view has drawn, for as long as these tests are what
 *   was asked last; once the results take it, the view is narrowed and told as below.
 * - `available`, each time the view has drawn after the step ran with these tests, and every entry
 *   it was given is one that passed them. That the step ran does not show the view is narrowed:
 *   something else may sit on the same step, or between it and the view.
 * - `unavailable`, the first time the view has drawn without the step having run, or with an entry
 *   that did not pass, whether or not it was seen narrowed before. The place then stops narrowing,
 *   and the view shows what Bases gives it. Nothing more is told after that: the drawings that
 *   follow are not narrowed because nothing narrows them, which says nothing new about the view.
 *
 * As long as the view has not drawn, nothing is told: Bases may not have got to it yet.
 *
 * A test that throws for an entry never reaches Bases. The view is given its entries as Bases
 * makes them, the place stops narrowing, nothing more is told, and `failed` is told, once, right
 * then: while Bases is working out the view.
 *
 * Nothing is told after the view has been asked to narrow by something else.
 */
export function narrow(controller: BasesController, tests: EntryTest[], tell?: (state: ViewState) => void, failed?: () => void): void {
	const overlay = overlays.get(controller) ?? (tests.length > 0 ? overlayOf(controller) : undefined);
	if (!overlay || (overlay.tests.length === 0 && tests.length === 0)) {
		return;
	}
	overlay.tests = tests;
	delete overlay.kept;
	delete overlay.tell;
	overlay.failed = failed;
	if (tests.length > 0) {
		if (tell) {
			overlay.tell = tell;
			// The drawing is watched apart from the step, so also where the step cannot be put.
			watchDrawing(controller, (shown) => drawn(controller, overlay, shown));
		}
		if (!overlay.step && !putInPlace(controller, overlay)) {
			tell?.('unavailable');
			return;
		}
	}
	controller.requestNotifyView();
}

/**
 * Called each time the view of a place has drawn. While the place is asked to narrow, every drawing
 * is looked at, and tells whether the view is seen to be narrowed: one drawing that is narrowed
 * says nothing about the next.
 *
 * A drawing that is not narrowed ends the looking, before Bases is asked to draw the view as it
 * makes it. So that drawing, and every one after it, tells nothing and asks for nothing: a view
 * cannot go back and forth, or be drawn round and round, on the strength of its own drawings. Only
 * a new request to narrow starts the looking again.
 */
function drawn(controller: BasesController, overlay: Overlay, shown: BasesEntry[]): void {
	const { kept, tell } = overlay;
	if (!tell) {
		return;
	}
	if (!overlay.step) {
		// The results did not take the step when the place was asked to narrow, and this drawing was
		// made without it. They may take it by now; the drawing that follows then shows how the view stands.
		if (putInPlace(controller, overlay)) {
			controller.requestNotifyView();
		}
		return;
	}
	if (sawNarrowed(kept, shown)) {
		tell('available');
		return;
	}
	delete overlay.tell;
	// Narrowing that does not reach the view may still reach what Bases counts: none is better than half.
	overlay.tests = [];
	delete overlay.kept;
	controller.requestNotifyView();
	tell('unavailable');
}

/** Leaves a place as Bases made it: the view is no longer narrowed, and the step is taken off. */
export function release(controller: BasesController): void {
	const overlay = overlays.get(controller);
	if (!overlay) {
		return;
	}
	overlays.delete(controller);
	stopWatchingDrawing(controller);
	stopKeepingColumnsOf(controller);
	// Under a step another plugin put on top, this one stays, and passes every entry through.
	overlay.tests = [];
	delete overlay.kept;
	delete overlay.tell;
	const { results } = controller;
	if (overlay.step && results.values === overlay.step) {
		if (overlay.replaced) {
			results.values = overlay.replaced;
		} else {
			delete (results as Partial<BasesResults>).values;
		}
	}
	controller.requestNotifyView();
}

function overlayOf(controller: BasesController): Overlay {
	const overlay: Overlay = { tests: [] };
	overlays.set(controller, overlay);
	return overlay;
}

/**
 * Puts the step that narrows on the results of a place, in front of the step they have, and tells
 * whether they took it. The results of a controller are the same map for as long as it lives.
 */
function putInPlace(controller: BasesController, overlay: Overlay): boolean {
	const { results }: { results: BasesResults } = controller;
	const original = results.values;
	const replaced = Object.prototype.hasOwnProperty.call(results, 'values') ? original : undefined;
	const step: TakeEntries = () => {
		const { tests } = overlay;
		if (tests.length === 0) {
			return original.call(results);
		}
		// A board shown here is kept from saving, as its order of columns, only the columns narrowing leaves it.
		keepColumnsOf(controller, () => (overlays.get(controller)?.tests.length ?? 0) > 0);
		const entries = Array.from(original.call(results));
		let kept: BasesEntry[];
		try {
			kept = entries.filter((entry) => tests.every((test) => test(entry)));
		} catch {
			// Thrown here, it would end Bases' working out of the view, which would then show nothing.
			const { failed } = overlay;
			overlay.tests = [];
			delete overlay.kept;
			delete overlay.tell;
			delete overlay.failed;
			failed?.();
			return entries.values();
		}
		overlay.kept = new Set(kept);
		return kept.values();
	};
	if (!takesStep(results, step)) {
		return false;
	}
	overlay.step = step;
	overlay.replaced = replaced;
	return true;
}
