import { Component, type App, type EventRef, type TFile } from 'obsidian';
import type { BasesController } from './internals';
import { removeToggleHost, toggleHostOf } from './toolbar-host';

/** A view of a base that is live in Obsidian, as the rest of the plugin sees it. */
export interface ViewHandle {
	/** The file of the base on screen; null while the place shows no base. */
	readonly baseFile: TFile | null;
	/** The name of the view on screen; empty while the place shows no view. */
	readonly viewName: string;
	/** The element the toggles of the view are drawn in; null when the place cannot hold them. */
	toggleHost(): HTMLElement | null;
}

/**
 * Finds the bases shown in tabs of their own and hands out one view handle for each:
 * when the base is found, and again each time its tab shows another view, another base, or none.
 */
export class ViewLocator extends Component {
	/** The places found so far, each with its subscription to changes of view. */
	private readonly found = new WeakMap<BasesController, EventRef>();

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

	onunload(): void {
		for (const controller of baseTabControllers(this.app)) {
			const subscription = this.found.get(controller);
			if (subscription) {
				controller.events.offref(subscription);
				this.found.delete(controller);
				removeToggleHost(controller);
			}
		}
	}

	private locate(): void {
		for (const controller of baseTabControllers(this.app)) {
			if (this.found.has(controller)) {
				continue;
			}
			const view: ViewHandle = {
				get baseFile() {
					return controller.query?.file ?? null;
				},
				get viewName() {
					return controller.viewName;
				},
				toggleHost: () => toggleHostOf(controller),
			};
			this.found.set(
				controller,
				controller.events.on('view-changed', () => this.onView(view)),
			);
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
		typeof controller.applySearchQuery === 'function' &&
		controller.results instanceof Map &&
		// Elements are told by what is asked of them: one in another window of Obsidian is no HTMLElement of this one.
		typeof controller.viewContainerEl?.closest === 'function' &&
		typeof controller.viewHeaderEl?.closest === 'function'
	);
}
