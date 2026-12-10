import { Component, type App, type EventRef, type TFile } from 'obsidian';
import type { Place } from '../state/place-key';
import { readCriteria } from './evaluator';
import type { BasesController } from './internals';
import { narrow, release } from './overlay';
import { removeToggleHost, toggleHostOf } from './toolbar-host';

/** A view of a base that is live in Obsidian, as the rest of the plugin sees it. */
export interface ViewHandle {
	/** Where the base on screen is shown; null while the place shows no base. */
	readonly place: Place | null;
	/** The file of the base on screen; null while the place shows no base. */
	readonly baseFile: TFile | null;
	/** The name of the view on screen; empty while the place shows no view. */
	readonly viewName: string;
	/** The element the toggles of the view are drawn in; null when the place cannot hold them. */
	toggleHost(): HTMLElement | null;
	/**
	 * Narrows the view to the notes that meet every one of the criteria, each written in Bases'
	 * filter language, without changing the base. With no criteria the view shows all its notes again.
	 *
	 * `whenNarrowed` is called once the view has been seen to draw its notes with none among them
	 * that fails the criteria. It is not called when that is never seen, nor after the view has been
	 * asked to narrow by something else.
	 */
	narrowBy(criteria: string[], whenNarrowed?: () => void): void;
}

/**
 * Finds the bases shown in tabs of their own and hands out one view handle for each:
 * when the base is found, and again each time its tab shows another view, another base, or none.
 */
export class ViewLocator extends Component {
	/** The places found so far, each with its view handle and its subscription to changes of view. */
	private readonly found = new WeakMap<BasesController, { view: ViewHandle; subscription: EventRef }>();

	constructor(
		private readonly app: App,
		private readonly onView: (view: ViewHandle) => void,
	) {
		super();
	}

	onload(): void {
		this.app.workspace.onLayoutReady(() => this.locate());
		this.registerEvent(this.app.workspace.on('layout-change', () => this.locate()));
	}

	/** The view handles of the places that are live right now; one that was closed is no longer among them. */
	liveViews(): ViewHandle[] {
		return baseTabControllers(this.app).flatMap((controller) => this.found.get(controller)?.view ?? []);
	}

	onunload(): void {
		for (const controller of baseTabControllers(this.app)) {
			const subscription = this.found.get(controller)?.subscription;
			if (subscription) {
				controller.events.offref(subscription);
				this.found.delete(controller);
				removeToggleHost(controller);
				release(controller);
			}
		}
	}

	private locate(): void {
		for (const controller of baseTabControllers(this.app)) {
			if (this.found.has(controller)) {
				continue;
			}
			const view: ViewHandle = {
				get place(): Place | null {
					const base = controller.query?.file?.path;
					return base === undefined ? null : { kind: 'tab', base };
				},
				get baseFile() {
					return controller.query?.file ?? null;
				},
				get viewName() {
					return controller.viewName;
				},
				toggleHost: () => toggleHostOf(controller),
				narrowBy: (criteria, whenNarrowed) => {
					const { query } = controller;
					narrow(controller, query ? criteria.map((one) => readCriteria(query, one)) : [], whenNarrowed);
				},
			};
			this.found.set(controller, {
				view,
				subscription: controller.events.on('view-changed', () => this.onView(view)),
			});
			this.onView(view);
		}
	}
}

/**
 * The controllers of the bases shown in tabs of their own. Every controller listens for changes of
 * the vault's settings, and the vault keeps each listener together with the object it belongs to.
 */
function baseTabControllers(app: App): BasesController[] {
	const listeners = (app.vault as unknown as { _?: Record<string, { ctx?: unknown }[] | undefined> })._?.['config-changed'] ?? [];
	return listeners
		.map((listener) => listener.ctx)
		.filter(isController)
		// A base shown inside a note sits in an element Bases marks as an embed.
		.filter((controller) => !controller.viewContainerEl.closest('.bases-embed'));
}

function isController(candidate: unknown): candidate is BasesController {
	const controller = candidate as Partial<BasesController> | null | undefined;
	return (
		!!controller &&
		typeof controller.requestNotifyView === 'function' &&
		controller.results instanceof Map &&
		// Elements are told by what is asked of them: one in another window of Obsidian is no HTMLElement of this one.
		typeof controller.viewContainerEl?.closest === 'function' &&
		typeof controller.viewHeaderEl?.closest === 'function'
	);
}
