import { parseYaml, Plugin } from 'obsidian';
import { ViewLocator, type ViewHandle } from './bases/locator';
import { readOffered } from './definitions/reader';
import { SwitchStore } from './state/switch-store';
import { drawToggles } from './ui/toggles';

export default class QuickFiltersPlugin extends Plugin {
	/** Which quick filters are switched on in each view of each place. */
	private readonly switches = new SwitchStore();

	onload(): void {
		this.addChild(new ViewLocator(this.app, (view) => void this.showToggles(view)));
	}

	/**
	 * Shows a toggle in the view for each quick filter the view offers, as the file of its base has
	 * them, and narrows the view by the ones that are switched on in it. A click on a toggle
	 * switches its quick filter on or off for that view in that place.
	 */
	private async showToggles(view: ViewHandle): Promise<void> {
		// What the place showed before may have been narrowed; the view it shows now is not, until its own switches are known.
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
		const show = drawToggles(host, offered, ({ caption }) => {
			this.switches.flip(place, viewName, caption);
			narrowBySwitchedOn();
		});
		narrowBySwitchedOn();
	}
}
