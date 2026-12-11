import { parseYaml, Plugin } from 'obsidian';
import { Authoring, type Offering } from './authoring/authoring';
import { settle } from './authoring/change';
import type { ViewState } from './bases/capability';
import { ViewLocator, type ViewHandle } from './bases/locator';
import type { QuickFilterDefinition } from './definitions/model';
import { holdsView, readOffered } from './definitions/reader';
import { placeKey, type Place } from './state/place-key';
import { SwitchStore } from './state/switch-store';
import { looksOf, type Look } from './ui/looks';
import { drawEditing } from './ui/editing';
import { drawActionsControl } from './ui/menu';
import { Notices } from './ui/notices';
import { closeList, drawListControl } from './ui/picker';
import { drawToggles } from './ui/toggles';

/** The one key the switch document is kept under on a device. Obsidian keeps it apart for each vault. */
const SWITCHES_KEY = 'quick-filters-switches';

/** What a live view was last drawn for, and how to make it follow the switches of its place and that view. */
interface Drawn {
	viewName: string;
	narrowBySwitchedOn: () => void;
}

export default class QuickFiltersPlugin extends Plugin {
	/**
	 * Which quick filters are switched on in each view of each place. It is kept in what Obsidian
	 * keeps for this vault on this device, which does not sync; the data file of the plugin does.
	 */
	private readonly switches = new SwitchStore({
		read: (): unknown => this.app.loadLocalStorage(SWITCHES_KEY),
		write: (document) => this.app.saveLocalStorage(SWITCHES_KEY, document),
	});
	private readonly locator = new ViewLocator(this.app, (view) => void this.showToggles(view));
	/** What a user can do, from a view, that changes the file of its base. */
	private readonly authoring = new Authoring({
		app: this.app,
		switches: this.switches,
		liveViews: () => this.locator.liveViews(),
		handOut: (view) => void this.showToggles(view),
	});
	/** What is said in passing, once for each reason for as long as the plugin runs. */
	private readonly notices = new Notices();
	/** The live views that show toggles. Kept by view handle only to find them again; no switch is kept here. */
	private readonly drawn = new WeakMap<ViewHandle, Drawn>();
	/** How many times each view has been handed out. A hand-out that is not the last one of its view draws nothing and drops nothing. */
	private readonly handOuts = new WeakMap<ViewHandle, number>();

	onload(): void {
		this.addChild(this.locator);
		// Switches are kept by the path of the base, and so is what is being edited: they go with a base that is renamed or moved, and with one that is deleted.
		this.registerEvent(
			this.app.vault.on('rename', (file, oldPath) => {
				this.switches.moved(oldPath, file.path);
				this.authoring.moved(oldPath, file.path);
			}),
		);
		this.registerEvent(
			this.app.vault.on('delete', (file) => {
				this.switches.deleted(file.path);
				this.authoring.deleted(file.path);
			}),
		);
		// A list left open would outlive the views it was opened from.
		this.register(closeList);
	}

	/**
	 * Shows, in the view, the control of the list of the quick filters the view offers, as the file
	 * of its base has them, and a toggle for each one the view pins and for each one that narrows it,
	 * and narrows the view by the ones that are switched on in it, pinned or not. A click on a toggle, or a quick filter chosen from
	 * the list, switches that quick filter on or off for that view in that place, wherever it is on screen.
	 */
	private async showToggles(view: ViewHandle): Promise<void> {
		const handOut = (this.handOuts.get(view) ?? 0) + 1;
		this.handOuts.set(view, handOut);
		// A list that is open holds what a view offered before this.
		closeList();
		// What the place showed before may have been narrowed; the view it shows now is not, until its own switches are known.
		this.drawn.delete(view);
		view.narrowBy([]);
		const { baseFile, place, viewName } = view;
		const base: unknown = baseFile ? parseYaml(await this.app.vault.cachedRead(baseFile)) : null;
		// The place may show something else by the time the file is read; the handle is handed out again for that.
		if (view.baseFile !== baseFile || view.viewName !== viewName) {
			return;
		}
		// The view may have been handed out again while the file was read, and the file may have been
		// written since: what was read then may be older than what the later hand-out reads.
		if (this.handOuts.get(view) !== handOut) {
			return;
		}
		// Bases tells at once of a view renamed in it, and writes the change to the file about two seconds later:
		// until then the file holds no view by that name. The view is drawn as the file has it now, and handed out
		// again once Bases has written, unless it has been handed out since or is gone.
		if (baseFile && !holdsView(base, viewName) && view.holdsUnsavedChange()) {
			void settle(() => view.holdsUnsavedChange()).then((written) => {
				if (written && this.handOuts.get(view) === handOut && this.locator.liveViews().includes(view)) {
					void this.showToggles(view);
				}
			});
		}
		const host = view.toggleHost();
		if (!place || !host) {
			return;
		}
		// How the view last said it stands with narrowing.
		let standing: ViewState = 'pending';
		// What the authoring actions offered in the view are about; none are offered where no file of a base is shown.
		const offering: Offering | null = baseFile && { view, baseFile, viewName, standing: () => standing };
		// While a quick filter is being edited in the view, the view says so, with what ends the edit.
		drawEditing(host, offering && this.authoring.editingIn(offering));
		const offered = readOffered(base, viewName);
		// A quick filter whose criteria Bases cannot understand is invalid, and cannot be switched: why, by caption.
		const reasons = view.whyInvalid(offered.map(({ criteria }) => criteria));
		const invalid = new Map(offered.flatMap(({ caption }, at): [string, string][] => (reasons[at] ? [[caption, reasons[at]]] : [])));
		// A switch for a quick filter the view has stopped offering is forgotten for good, and nothing is said about it.
		this.switches.keepOnly(
			place,
			viewName,
			offered.map(({ caption }) => caption),
		);
		// The toggles and the list outlive a change of the place itself: a base renamed while it is open keeps
		// them, and is known by its new path from then on. So the place is asked for each time it is needed.
		const flip = ({ caption }: QuickFilterDefinition): void => {
			const now = view.place;
			if (now) {
				this.switches.flip(now, viewName, caption);
				this.followSwitches(now, viewName);
			}
		};
		// How each quick filter the view offers is drawn right now, as a toggle and as a row of the list.
		let looks: ReadonlyMap<string, Look> = new Map();
		// The control of the list is there whatever the view offers: a view that offers nothing has an empty list.
		const list = drawListControl(
			this.app,
			host,
			offered,
			({ caption }) => looks.get(caption) ?? 'off',
			flip,
			// What can be done about one quick filter, in a menu in its row of the list.
			({ caption }) => {
				const quickFilter = offered.find((one) => one.caption === caption);
				return offering && quickFilter ? this.authoring.actionsOfQuickFilter(offering, quickFilter) : [];
			},
			invalid,
		);
		// What can be done about the quick filters of the view as a whole, in a menu beside the control of the list.
		drawActionsControl(host, offering ? this.authoring.actionsOfView(offering) : []);
		// A pinned quick filter has a toggle, and one that is not pinned has one while it narrows the view.
		const toggles = drawToggles(host, offered, flip, invalid);
		const narrowBySwitchedOn = (): void => {
			const now = view.place;
			const switchedOn = now ? this.switches.switchedOn(now, viewName) : [];
			// Every quick filter the view offers narrows it while it is switched on, whether or not it has a
			// toggle, unless it is invalid: its switch is kept as it is remembered, and applies once Bases understands it.
			const narrowing = offered.filter(({ caption }) => switchedOn.includes(caption) && !invalid.has(caption));
			const captions = narrowing.map(({ caption }) => caption);
			const show = (state: ViewState): void => {
				standing = state;
				looks = looksOf(
					looks,
					offered.map(({ caption }) => caption),
					captions,
					state,
					Array.from(invalid.keys()),
				);
				// The count of the list first: it takes room from the toggles, which keep the one last pressed in sight.
				list.show();
				toggles.show(looks);
			};
			// Asked to narrow, the view is pending until it is told how it stands.
			show('pending');
			view.narrowBy(
				narrowing.map(({ criteria }) => criteria),
				(state) => {
					show(state);
					if (state === 'unavailable') {
						// The view goes on saying so itself; the notice is for whoever is not looking at it.
						this.notices.raiseOnce('unavailable');
					}
				},
			);
		};
		this.drawn.set(view, { viewName, narrowBySwitchedOn });
		narrowBySwitchedOn();
		// Whether the toggles fit in the toolbar is known once they are drawn.
		host.settle();
	}

	/** Has every live view of a place that shows the view narrow by what is switched on there now. */
	private followSwitches(place: Place, viewName: string): void {
		const key = placeKey(place);
		for (const view of this.locator.liveViews()) {
			const drawn = this.drawn.get(view);
			if (drawn?.viewName === viewName && view.place && placeKey(view.place) === key) {
				drawn.narrowBySwitchedOn();
			}
		}
	}
}
