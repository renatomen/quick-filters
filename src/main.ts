import { parseYaml, Plugin } from 'obsidian';
import { ViewLocator, type ViewHandle } from './bases/locator';
import { readOffered } from './definitions/reader';
import { placeKey, type Place } from './state/place-key';
import { SwitchStore } from './state/switch-store';
import { drawToggles } from './ui/toggles';

/** The one key the switch document is kept under on a device. Obsidian keeps it apart for each vault. */
const SWITCHES_KEY = 'quick-filters-switches';

/** What a live view was last drawn for, and how to make it follow the switches of that place and view. */
interface Drawn {
	place: string;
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
	/** The live views that show toggles. Kept by view handle only to find them again; no switch is kept here. */
	private readonly drawn = new WeakMap<ViewHandle, Drawn>();

	onload(): void {
		this.addChild(this.locator);
	}

	/**
	 * Shows a toggle in the view for each quick filter the view offers, as the file of its base has
	 * them, and narrows the view by the ones that are switched on in it. A click on a toggle
	 * switches its quick filter on or off for that view in that place, wherever it is on screen.
	 */
	private async showToggles(view: ViewHandle): Promise<void> {
		// What the place showed before may have been narrowed; the view it shows now is not, until its own switches are known.
		this.drawn.delete(view);
		view.narrowBy([]);
		const { baseFile, place, viewName } = view;
		const base: unknown = baseFile ? parseYaml(await this.app.vault.cachedRead(baseFile)) : null;
		// The place may show something else by the time the file is read; the handle is handed out again for that.
		if (view.baseFile !== baseFile || view.viewName !== viewName) {
			return;
		}
		const host = view.toggleHost();
		if (!place || !host) {
			return;
		}
		const offered = readOffered(base, viewName);
		// A switch for a quick filter the view has stopped offering is forgotten for good, and nothing is said about it.
		this.switches.keepOnly(
			place,
			viewName,
			offered.map(({ caption }) => caption),
		);
		const show = drawToggles(host, offered, ({ caption }) => {
			this.switches.flip(place, viewName, caption);
			this.followSwitches(place, viewName);
		});
		const narrowBySwitchedOn = (): void => {
			const switchedOn = this.switches.switchedOn(place, viewName);
			const narrowing = offered.filter(({ caption }) => switchedOn.includes(caption));
			const captions = narrowing.map(({ caption }) => caption);
			show(captions, false);
			view.narrowBy(
				narrowing.map(({ criteria }) => criteria),
				() => show(captions, true),
			);
		};
		this.drawn.set(view, { place: placeKey(place), viewName, narrowBySwitchedOn });
		narrowBySwitchedOn();
	}

	/** Has every live view of a place that shows the view narrow by what is switched on there now. */
	private followSwitches(place: Place, viewName: string): void {
		const key = placeKey(place);
		for (const view of this.locator.liveViews()) {
			const drawn = this.drawn.get(view);
			if (drawn?.place === key && drawn.viewName === viewName) {
				drawn.narrowBySwitchedOn();
			}
		}
	}
}
