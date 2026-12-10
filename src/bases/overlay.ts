import type { EntryTest } from './evaluator';
import type { BasesController } from './internals';

/** What narrows one place: the wrapper put on its controller, and the tests an entry must pass right now. */
interface Overlay {
	tests: EntryTest[];
	wrapper: BasesController['applySearchQuery'];
	/** What the controller itself held in the wrapper's place, when it held anything: another plugin's wrapper. */
	replaced?: BasesController['applySearchQuery'];
}

const overlays = new WeakMap<BasesController, Overlay>();

/**
 * Narrows the view of a place to the entries that pass every test, in memory: nothing is written.
 * With no tests the view shows what Bases gives it.
 *
 * The narrowing sits on the step where Bases applies its search box, which runs before Bases
 * sorts, limits, groups and summarises. A controller is wrapped the first time it is narrowed.
 */
export function narrow(controller: BasesController, tests: EntryTest[]): void {
	const overlay = overlays.get(controller) ?? (tests.length > 0 ? wrap(controller) : undefined);
	if (!overlay || (overlay.tests.length === 0 && tests.length === 0)) {
		return;
	}
	overlay.tests = tests;
	controller.requestNotifyView();
}

/** Leaves a place as Bases made it: the view is no longer narrowed, and the wrapper is taken off. */
export function release(controller: BasesController): void {
	const overlay = overlays.get(controller);
	if (!overlay) {
		return;
	}
	overlays.delete(controller);
	// Under a wrapper another plugin put on top, this one stays, and passes every entry through.
	overlay.tests = [];
	if (controller.applySearchQuery === overlay.wrapper) {
		if (overlay.replaced) {
			controller.applySearchQuery = overlay.replaced;
		} else {
			delete (controller as Partial<BasesController>).applySearchQuery;
		}
	}
	controller.requestNotifyView();
}

function wrap(controller: BasesController): Overlay {
	const original = controller.applySearchQuery;
	const overlay: Overlay = {
		tests: [],
		wrapper(this: BasesController, entries, order) {
			const { tests } = overlay;
			const kept = tests.length > 0 ? entries.filter((entry) => tests.every((test) => test(entry))) : entries;
			return original.call(this, kept, order);
		},
	};
	if (Object.prototype.hasOwnProperty.call(controller, 'applySearchQuery')) {
		overlay.replaced = original;
	}
	controller.applySearchQuery = overlay.wrapper;
	overlays.set(controller, overlay);
	return overlay;
}
