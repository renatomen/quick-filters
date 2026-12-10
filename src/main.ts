import { parseYaml, Plugin } from 'obsidian';
import { ViewLocator, type ViewHandle } from './bases/locator';
import { readOffered } from './definitions/reader';
import { drawToggles } from './ui/toggles';

export default class QuickFiltersPlugin extends Plugin {
	onload(): void {
		this.addChild(new ViewLocator(this.app, (view) => void this.showToggles(view)));
	}

	/** Shows a toggle in the view for each quick filter the view offers, as the file of its base has them. */
	private async showToggles(view: ViewHandle): Promise<void> {
		const { baseFile, viewName } = view;
		const base: unknown = baseFile ? parseYaml(await this.app.vault.cachedRead(baseFile)) : null;
		// The place may show something else by the time the file is read; the handle is handed out again for that.
		if (view.baseFile !== baseFile || view.viewName !== viewName) {
			return;
		}
		const host = view.toggleHost();
		if (host) {
			drawToggles(host, readOffered(base, viewName));
		}
	}
}
