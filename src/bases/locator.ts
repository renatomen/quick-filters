import { Component, type App, type EventRef, type TFile } from 'obsidian';
import type { Criteria } from '../definitions/model';
import { baseKeyOf, type Place } from '../state/place-key';
import { readBaseInMemory, stopWatchingBaseInMemory, watchBaseInMemory } from './base-in-memory';
import { changeInEveryPlace, tabOf, wholeBaseOf, type Changed, type NotChanged } from './change-in-memory';
import type { ViewState } from './capability';
import { preview, type DraftOptions } from './draft';
import { canEvaluate, readCriteria, whyInvalid } from './evaluator';
import type { BasesController, BasesEntry } from './internals';
import { narrow, release } from './overlay';
import { drawingOfHost, hidesHost, removeToggleHost, settleHost, toggleHostOf, type ToggleHost } from './toolbar-host';
import { isWritten, writtenBaseOf } from './written';

/** A view of a base that is live in Obsidian, as the rest of the plugin sees it. */
export interface ViewHandle {
	/** Where the base on screen is shown; null while the place shows no base. */
	readonly place: Place | null;
	/** The base on screen: a base file, or a base written in a note; null while the place shows no base. */
	readonly base: ShownBase | null;
	/** The name of the view on screen; empty while the place shows no view. */
	readonly viewName: string;
	/**
	 * What quick filters read of the base the place shows, as Bases holds it in memory there: the
	 * plain data a base file holds, cut to the section of quick filters and, for each view, its name
	 * and its choices. Bases saves the file from it a moment after each change made in the place, and
	 * reads it anew from the file when the file changes. Null while the place shows no base.
	 */
	baseInMemory(): unknown;
	/** Mounts independent native conditions. The caller disposes them when the draft closes. */
	preview(options: DraftOptions): () => void;
	/** Where the view shows its quick filters; null when the place cannot show them. */
	toggleHost(): ToggleHost | null;
	/**
	 * Narrows the view to the notes that meet every one of the criteria, each written in Bases'
	 * filter language, without changing the base. With no criteria the view shows all its notes again.
	 *
	 * From then on the view is pending. `tell` is told how it stands with this narrowing once that
	 * is known: `available` once the view has been seen to draw its notes with none among them that
	 * fails the criteria, and `unavailable` when there is evidence that narrowing does not take effect
	 * in it, such as Bases having no evaluator there to judge criteria with; the view then shows all
	 * its notes. Nothing is told after the view has been asked to narrow by something else.
	 */
	narrowBy(criteria: Criteria[], tell?: (state: ViewState) => void): void;
	/**
	 * For each of the criteria, why Bases cannot understand them, in words, as the base on screen
	 * would use them; null for criteria it can. All null while the place shows no base, and where
	 * Bases has no evaluator to judge criteria with: that says nothing of the criteria themselves.
	 */
	whyInvalid(criteria: Criteria[]): (string | null)[];
}

/** A base on screen, as the authoring actions know it: a base file, or a base written in a note. */
export interface ShownBase {
	/** The file Bases saves the base to: the base file, or the note the base is written in. */
	readonly file: TFile;
	/** For a base written in a note, which of the bases written there it is, counted from 0; null for a base file. */
	readonly block: number | null;
	/**
	 * The same for every place that shows the base, now: the path of its file, or for a base written
	 * in a note the key of its place. A file renamed meanwhile is known by its new path.
	 */
	readonly key: string;
}

/**
 * A base, as the authoring actions read and change it: through the base Bases holds in memory in
 * every live place that shows it, which Bases alone saves to the file (KTD8).
 */
export interface BaseInMemory {
	/**
	 * The whole base as the plain data its file holds, as Bases holds it in memory at the place that
	 * shows it in a tab of its own, or at another place when none does; null when no live place shows it.
	 */
	read(): unknown;
	/**
	 * Changes the base as `how` says of the base `read` gives, in every live place that shows it, has
	 * Bases save it, and reads the file back. Answers with what `how` made once the file holds the
	 * change; with why not otherwise: `how` refused, no place shows the base (`not-open`), or the file
	 * did not come to hold the change (`not-saved`).
	 *
	 * Meanwhile no view of the base is handed out; once the change is settled, each is, a moment after
	 * the answer: what is done in the same turn as the answer, such as setting switches, comes first.
	 */
	change<Made extends Changed, Reason extends string>(how: (base: unknown) => Made | { refused: Reason }): Promise<Made | { refused: Reason | NotChanged }>;
}

/**
 * Finds the bases shown in tabs of their own, embedded in notes and written in notes, and hands out one view handle
 * for each: when the base is found, again each time its place shows another view, another base, or
 * none, and again each time what quick filters read of the base it holds in memory changes.
 */
export class ViewLocator extends Component {
	/**
	 * The places found so far, each with its view handle, its subscription to changes of view, and
	 * whether it hid its host when it was last looked at.
	 */
	private readonly found = new WeakMap<BasesController, { view: ViewHandle; subscription: EventRef; hidden: boolean }>();
	/**
	 * Told when an element a place hides its host by changes size, as it does when it starts or stops
	 * being drawn: a CSS snippet turned on or off, a tab brought to the front. Nothing else tells of it.
	 * Whether the place hides its host is then looked at anew, a moment later, out of the drawing.
	 */
	private readonly sizes = new ResizeObserver(() => window.setTimeout(() => this.lookAtHosts()));
	/** The elements `sizes` watches. One is never watched twice: watched again, it would be reported again, and so on for ever. */
	private watched = new WeakSet<Element>();
	/** The places whose base is being changed: their views are not handed out until the change is settled. */
	private readonly held = new Map<BasesController, number>();

	constructor(
		private readonly app: App,
		private readonly onView: (view: ViewHandle) => void,
	) {
		super();
	}

	onload(): void {
		this.app.workspace.onLayoutReady(() => this.locate());
		this.registerEvent(this.app.workspace.on('layout-change', () => this.locate()));
		// A note makes the controller of a base embedded in it when it draws the embed, which can be long after the
		// note was opened: once it is scrolled to, or once the embed is written. Nothing tells the workspace of it,
		// but the embed draws its notes once its controller has the base: controllers are looked for then.
		const watch = new MutationObserver((changes) => {
			if (changes.some((change) => touchesEmbed(change))) {
				this.locate();
			}
		});
		// The window of the workspace; one that is opened apart from it has a document of its own, not watched.
		watch.observe(this.app.workspace.containerEl.doc.body, { childList: true, subtree: true });
		this.register(() => watch.disconnect());
		this.register(() => this.sizes.disconnect());
	}

	/** The view handles of the places that are live right now; one that was closed is no longer among them. */
	liveViews(): ViewHandle[] {
		return placeControllers(this.app).flatMap((controller) => this.found.get(controller)?.view ?? []);
	}

	/** A base on screen, as the authoring actions read and change it. */
	baseInMemory(base: ShownBase): BaseInMemory {
		// The live places of the base, the one that shows it in a tab of its own first: a tab can be had to save at once.
		// Then the ones drawn: of a base written in a note shown for reading, the one drawn saves the note at once,
		// and the one of the editor hidden behind it would have the editor save it later.
		const places = (): BasesController[] => {
			const showing = placeControllers(this.app).filter((controller) => baseOf(this.app, controller)?.key === base.key);
			const rank = (controller: BasesController): number => {
				if (tabOf(this.app, controller)) {
					return 0;
				}
				return controller.viewContainerEl.isShown() ? 1 : 2;
			};
			return showing.sort((one, other) => rank(one) - rank(other));
		};
		return {
			read: () => {
				const [first] = places();
				return first ? wholeBaseOf(first) : null;
			},
			change: async (how) => {
				const changing = places();
				for (const controller of changing) {
					this.held.set(controller, (this.held.get(controller) ?? 0) + 1);
				}
				try {
					return await changeInEveryPlace(this.app, base, changing, how);
				} finally {
					// Out of this turn: the action that asked settles its switches first, in the turn of the answer.
					window.setTimeout(() => {
						for (const controller of changing) {
							// Another tap can start a save before the previous save releases its hold.
							const pending = (this.held.get(controller) ?? 1) - 1;
							if (pending > 0) {
								this.held.set(controller, pending);
								continue;
							}
							this.held.delete(controller);
							const view = this.found.get(controller)?.view;
							if (view) {
								this.handOut(controller, view);
							}
						}
					});
				}
			},
		};
	}

	onunload(): void {
		for (const controller of placeControllers(this.app)) {
			const subscription = this.found.get(controller)?.subscription;
			if (subscription) {
				controller.events.offref(subscription);
				this.found.delete(controller);
				stopWatchingBaseInMemory(controller);
				removeToggleHost(controller);
				release(controller);
			}
		}
	}

	private locate(): void {
		const controllers = placeControllers(this.app);
		// Watched anew each time: a place that is gone is let go of, and a toolbar Bases made anew is watched.
		this.sizes.disconnect();
		this.watched = new WeakSet();
		for (const controller of controllers) {
			this.watch(controller);
		}
		for (const controller of controllers) {
			if (this.found.has(controller)) {
				continue;
			}
			const app = this.app;
			const view: ViewHandle = {
				get place(): Place | null {
					return placeOf(app, controller);
				},
				get base() {
					return baseOf(app, controller);
				},
				get viewName() {
					return controller.viewName;
				},
				baseInMemory: () => readBaseInMemory(controller.query),
				preview: (options) => preview(controller, options, () => entriesOf(controller)),
				toggleHost: () => {
					const host = toggleHostOf(controller);
					// A row the host moves to is watched as the toolbar was, for a place that starts or stops hiding it.
					return (
						host && {
							...host,
							settle: () => {
								const row = host.settle();
								this.watch(controller);
								return row;
							},
						}
					);
				},
				narrowBy: (criteria, tell) => {
					const { query } = controller;
					if (query && criteria.length > 0 && !canEvaluate(query, entriesOf(controller))) {
						// Criteria cannot be judged here: that is evidence, and the view shows its notes as Bases makes them.
						narrow(controller, []);
						tell?.('unavailable');
						return;
					}
					// Criteria Bases fails to apply are found out only on a note: one the view did not have when they
					// were judged makes them fail here. The view is handed out again, and they are judged with the notes it has now.
					const judgeAgain = (): void => {
						window.setTimeout(() => {
							if (this.found.get(controller)?.view === view) {
								this.handOut(controller, view);
							}
						});
					};
					narrow(controller, query ? criteria.map((one) => readCriteria(query, one)) : [], tell, judgeAgain);
				},
				whyInvalid: (criteria) => {
					const { query } = controller;
					const entries = entriesOf(controller);
					if (!query || !canEvaluate(query, entries)) {
						return criteria.map(() => null);
					}
					return criteria.map((one) => whyInvalid(query, one, entries));
				},
			};
			this.found.set(controller, {
				view,
				subscription: controller.events.on('view-changed', () => this.handOut(controller, view)),
				hidden: hidesHost(controller),
			});
			watchBaseInMemory(controller, () => {
				if (this.found.get(controller)?.view === view) {
					this.handOut(controller, view);
				}
			});
			this.handOut(controller, view);
		}
	}

	/** Hands a view out, unless the base of its place is being changed: it is handed out once that is settled. */
	private handOut(controller: BasesController, view: ViewHandle): void {
		if (!this.held.has(controller)) {
			this.onView(view);
		}
	}

	/** Has `sizes` watch the elements of a place that tell whether it hides its host, and whether its toggles fit, that it does not watch yet. */
	private watch(controller: BasesController): void {
		for (const element of drawingOfHost(controller)) {
			if (!this.watched.has(element)) {
				this.watched.add(element);
				this.sizes.observe(element);
			}
		}
	}

	/**
	 * Hands out again each view whose place has started or stopped hiding its host since it was last
	 * looked at: one that hides it is no longer narrowed, and one that shows it again is narrowed by
	 * its switches once more.
	 */
	private lookAtHosts(): void {
		for (const controller of placeControllers(this.app)) {
			// A place drawn for the first time, such as a tab brought to the front, can only now tell whether its toggles fit in its toolbar;
			// and Bases may have taken room from them in it since.
			settleHost(controller);
			this.watch(controller);
			const found = this.found.get(controller);
			const hidden = hidesHost(controller);
			if (found && found.hidden !== hidden) {
				found.hidden = hidden;
				this.handOut(controller, found.view);
			}
		}
	}
}

/**
 * The controllers of the bases shown in tabs of their own, embedded in notes and written in notes.
 * Every controller listens for changes of the vault's settings, and the vault keeps each listener
 * together with the object it belongs to.
 */
function placeControllers(app: App): BasesController[] {
	// The registry may be missing in another release, whatever the types of 1.15.1 say.
	const listeners = (app.vault as Partial<typeof app.vault>)._?.['config-changed'] ?? [];
	return listeners.map((listener) => listener.ctx).filter(isController);
}

/**
 * The base a controller runs: its file, or, for a base written in a note, the note and which of the
 * bases written there it is, asked each time, as the note may have changed above it. Null while it runs none.
 */
function baseOf(app: App, controller: BasesController): ShownBase | null {
	if (isWritten(controller)) {
		const written = writtenBaseOf(app, controller);
		return written && shownBase(written.note, written.block);
	}
	const file = controller.query?.file;
	return file ? shownBase(file, null) : null;
}

/** A base on screen, by the file Bases saves it to and, for a base written in a note, which of the bases written there it is. */
function shownBase(file: TFile, block: number | null): ShownBase {
	return {
		file,
		block,
		get key() {
			return block === null ? file.path : baseKeyOf({ kind: 'written', note: file.path, block });
		},
	};
}

/** Where a controller shows its base; null while it shows none. */
function placeOf(app: App, controller: BasesController): Place | null {
	const base = baseOf(app, controller);
	if (!base) {
		return null;
	}
	if (base.block !== null) {
		return { kind: 'written', note: base.file.path, block: base.block };
	}
	if (!isEmbedded(controller)) {
		return { kind: 'tab', base: base.file.path };
	}
	// Bases makes the controller of an embed with the note that holds it as its current file.
	const note = controller.currentFile?.path;
	return note === undefined ? null : { kind: 'embed', note, base: base.file.path };
}

/** Whether a controller runs a base shown inside a note, embedded or written there: Bases marks the element it sits in as an embed. */
function isEmbedded(controller: BasesController): boolean {
	return controller.viewContainerEl.closest('.bases-embed') !== null;
}

/** Whether a change to what is on screen added something inside a base shown in a note, or such a base itself. */
function touchesEmbed({ target, addedNodes }: MutationRecord): boolean {
	if (addedNodes.length === 0) {
		return false;
	}
	if (asElement(target)?.closest(EMBED)) {
		return true;
	}
	return Array.from(addedNodes).some((node) => {
		const added = asElement(node);
		return !!added && (added.matches(EMBED) || added.querySelector(EMBED) !== null);
	});
}

/** What Bases marks the element of a base shown inside a note with. */
const EMBED = '.bases-embed';

/** A node as an element, when it is one. Told by what is asked of it: one in another window of Obsidian is no Element of this one. */
function asElement(node: Node): Element | null {
	return typeof (node as Partial<Element>).closest === 'function' ? (node as Element) : null;
}

/** Every entry of the results of a place, past any step put where Bases takes them out, this plugin's included. */
function entriesOf(controller: BasesController): BasesEntry[] {
	return Array.from(Map.prototype.values.call(controller.results) as IterableIterator<BasesEntry>);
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
