import type { BasesController, BasesEntry, BasesLiveView } from './internals';

/** What watches one view object: the wrapper put on it, and who is told while it is watched. */
interface Watch {
	onDrawn: ((shown: BasesEntry[]) => void) | null;
	wrapper: BasesLiveView['onDataUpdated'];
	/** What the view object itself held in the wrapper's place, when it held anything: another wrapper. */
	replaced?: BasesLiveView['onDataUpdated'];
}

const watches = new WeakMap<BasesLiveView, Watch>();

/**
 * Tells each time the view a place has right now has drawn its notes, with the entries it was
 * given to draw. Bases has no event for this, so the step of the view that Bases calls with the
 * notes to show is wrapped, on that one view object. It does not touch the step that narrows.
 *
 * A view object is watched once; asking again for the same one changes nothing. A place gets a
 * new view object when its layout changes, and that one has to be watched anew.
 */
export function watchDrawing(controller: BasesController, onDrawn: (shown: BasesEntry[]) => void): void {
	const { view }: { view: BasesLiveView | null } = controller;
	if (!view || watches.has(view)) {
		return;
	}
	const original = view.onDataUpdated;
	const watch: Watch = {
		onDrawn,
		wrapper(this: BasesLiveView, ...rest) {
			const result = original.apply(this, rest);
			const shown: unknown = this.data?.data;
			if (Array.isArray(shown)) {
				watch.onDrawn?.(shown as BasesEntry[]);
			}
			return result;
		},
	};
	if (Object.prototype.hasOwnProperty.call(view, 'onDataUpdated')) {
		watch.replaced = original;
	}
	view.onDataUpdated = watch.wrapper;
	watches.set(view, watch);
}

/** Stops telling about the view a place has right now, and takes the wrapper off it. */
export function stopWatchingDrawing(controller: BasesController): void {
	const { view }: { view: BasesLiveView | null } = controller;
	const watch = view ? watches.get(view) : undefined;
	if (!view || !watch) {
		return;
	}
	watches.delete(view);
	// Under a wrapper something else put on top, this one stays, and tells nobody.
	watch.onDrawn = null;
	if (view.onDataUpdated === watch.wrapper) {
		if (watch.replaced) {
			view.onDataUpdated = watch.replaced;
		} else {
			delete (view as Partial<BasesLiveView>).onDataUpdated;
		}
	}
}
