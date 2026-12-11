import type { BasesController, BasesQuery, BasesViewEntries, TakesQuery } from './internals';

/**
 * What quick filters read of the base a place holds in memory, as the plain data a base file
 * holds: the section of quick filters, a top-level key Bases does not know and keeps as it is, and
 * for each view its name and its choices, a key of the view's entry Bases keeps the same way. The
 * rest of the base is left out. Null while the place has no base.
 */
export function readBaseInMemory(query: BasesQuery | null): unknown {
	if (!query) {
		return null;
	}
	const unknownKeys: unknown = query.unrecognizedData;
	const quickFilters = typeof unknownKeys === 'object' && unknownKeys !== null ? (unknownKeys as Record<string, unknown>).quickFilters : undefined;
	const views: BasesViewEntries = query.views;
	return { quickFilters, views: views.map((view) => ({ name: view.name, quickFilters: view.get('quickFilters') })) };
}

/** What watches one place: the step put where Bases gives it its base, and what it held in that place. */
interface Watch {
	step: TakesQuery['setQuery'];
	replaced?: TakesQuery['setQuery'];
}

const watches = new WeakMap<BasesController, Watch>();

/**
 * Tells, a moment later, each time Bases has read the base of a place anew from its file, which it
 * does when the file changed on disk and its text differs from what the place holds, and each time a
 * change made in the place has changed what quick filters read of it. Bases gives the place its base
 * each time, and tells nothing else; that step is wrapped, on that one controller. A place is
 * watched once.
 */
export function watchBaseInMemory(controller: BasesController, changed: () => void): void {
	if (watches.has(controller)) {
		return;
	}
	const place: TakesQuery = controller;
	const original = place.setQuery;
	let read = JSON.stringify(readBaseInMemory(controller.query));
	const watch: Watch = {
		step(this: BasesController, query) {
			const before = this.query;
			original.call(this, query);
			const now = JSON.stringify(readBaseInMemory(this.query));
			if (this.query !== before || now !== read) {
				read = now;
				// Out of Bases' own working: it is still giving the place its base.
				window.setTimeout(changed);
			}
		},
	};
	if (Object.prototype.hasOwnProperty.call(controller, 'setQuery')) {
		watch.replaced = original;
	}
	place.setQuery = watch.step;
	watches.set(controller, watch);
}

/** Stops watching a place, and takes the step off it where nothing was put on top of it. */
export function stopWatchingBaseInMemory(controller: BasesController): void {
	const watch = watches.get(controller);
	if (!watch) {
		return;
	}
	watches.delete(controller);
	const place: Partial<TakesQuery> = controller;
	if (place.setQuery === watch.step) {
		if (watch.replaced) {
			place.setQuery = watch.replaced;
		} else {
			delete place.setQuery;
		}
	}
}
