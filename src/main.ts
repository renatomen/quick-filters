import { Plugin } from 'obsidian';
import { Authoring, type Offering } from './authoring/authoring';
import type { ViewState } from './bases/capability';
import { ViewLocator, type ViewHandle } from './bases/locator';
import type { QuickFilterDefinition } from './definitions/model';
import { readNotOffered, readOffered } from './definitions/reader';
import { placeKey, type Place } from './state/place-key';
import { SwitchStore } from './state/switch-store';
import { looksOf, type Look } from './ui/looks';
import { drawEditing } from './ui/editing';
import type { ViewAction } from './ui/menu';
import { Notices } from './ui/notices';
import { closeList, closeListOf, drawListControl } from './ui/picker';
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
	private readonly locator = new ViewLocator(this.app, (view) => this.showToggles(view));
	/** Quick filter previews and changes opened from a view. */
	private readonly authoring = new Authoring({
		app: this.app,
		switches: this.switches,
		baseInMemory: (base) => this.locator.baseInMemory(base),
	});
	/** What is said in passing, once for each reason for as long as the plugin runs. */
	private readonly notices = new Notices();
	/** The live views that show toggles. Kept by view handle only to find them again; no switch is kept here. */
	private readonly drawn = new WeakMap<ViewHandle, Drawn>();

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
		this.register(() => this.authoring.closePreview());
	}

	/**
	 * Shows, in the view, the control of the list of the quick filters the view offers, as Bases holds
	 * its base in memory at the place, and a toggle for each one the view pins and for each one that narrows it,
	 * and narrows the view by the ones that are switched on in it, pinned or not. A click on a toggle, or a quick filter chosen from
	 * the list, switches that quick filter on or off for that view in that place, wherever it is on screen.
	 */
	private showToggles(view: ViewHandle): void {
		// What the place showed before may have been narrowed; the view it shows now is not, until its own switches are known.
		this.drawn.delete(view);
		view.narrowBy([]);
		const { base: shown, place, viewName } = view;
		// What Bases holds in memory is what the place shows: a change made there, a view renamed say, is in it at
		// once, while the file has it only once Bases has saved it, a moment later.
		const base = view.baseInMemory();
		const host = view.toggleHost();
		if (!place || !host) {
			// The list of the view, when it is open, has nothing left to be the list of.
			closeListOf(view);
			return;
		}
		// How the view last said it stands with narrowing.
		let standing: ViewState = 'pending';
		// What the authoring actions offered in the view are about: the base it shows, a base file or a base written in a note.
		const offering: Offering | null = shown && { view, base: shown, viewName, standing: () => standing };
		// While a quick filter is being edited in the view, the view says so, with what ends the edit.
		drawEditing(host, offering && this.authoring.editingIn(offering));
		const offered = readOffered(base, viewName);
		let remaining: QuickFilterDefinition[] | undefined;
		const additional = (expected = offered) => {
			// Confirmed changes can precede the redraw, including adding one choice and removing another.
			if (expected !== offered) return readNotOffered(base, viewName, expected);
			remaining ??= readNotOffered(base, viewName, offered);
			return remaining;
		};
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
		const actionsOf = ({ caption }: QuickFilterDefinition): ViewAction[] => {
			const quickFilter = offered.find((one) => one.caption === caption);
			return offering && quickFilter ? this.authoring.actionsOfQuickFilter(offering, quickFilter) : [];
		};
		// The control of the list is there whatever the view offers: a view that offers nothing has an empty list.
		const list = drawListControl(
			this.app,
			host,
			offered,
			{
				lookOf: ({ caption }) => looks.get(caption) ?? 'off',
				onChoose: flip,
				actionsOf,
				additional,
				inspect: (caption) => this.authoring.inspect(offering, caption),
				add: async (caption) => !!offering && this.authoring.addToView(offering, caption),
				pin: async (caption, pinned) => !!offering && this.authoring.pin(offering, caption, pinned),
				viewActions: offering ? this.authoring.actionsOfView(offering) : [],
			},
			invalid,
			// An open card must still describe the same definition, including a query from another view.
			{
				view,
				offer: (expected = offered) => {
					const now = view.place;
					const switchedOn = now ? this.switches.switchedOn(now, viewName) : [];
					const original = expected === offered ? null : new Set(offered.map(({ caption }) => caption));
					return JSON.stringify({
						base: shown?.key, viewName, offered: expected,
						additional: additional(expected),
						states: expected.map(({ caption, criteria }) => [
							original && !original.has(caption) ? view.whyInvalid([criteria])[0] : invalid.get(caption) ?? null,
							switchedOn.includes(caption),
						]),
					});
				},
			},
		);
		// A pinned quick filter has a toggle, and one that is not pinned has one while it narrows the view.
		const toggles = drawToggles(host, offered, flip, invalid, actionsOf);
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
