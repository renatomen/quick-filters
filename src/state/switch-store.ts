import { placeKey, type Place } from './place-key';

/**
 * Which quick filters are switched on: for each place, and each view by name in that place, the
 * captions. It is kept in memory, for as long as the plugin runs. Nothing here belongs to a pane:
 * every tab that shows the same view of the same place is answered alike.
 */
export class SwitchStore {
	/** By the key of the place, then by the name of the view: the captions that are switched on. */
	private readonly places = new Map<string, Map<string, string[]>>();

	/** The captions of the quick filters switched on in a view of a place, in the order they were switched on. */
	switchedOn(place: Place, view: string): string[] {
		return this.places.get(placeKey(place))?.get(view) ?? [];
	}

	/** Switches a quick filter on in a view of a place when it is off there, and off when it is on. */
	flip(place: Place, view: string, caption: string): void {
		const key = placeKey(place);
		const views = this.places.get(key) ?? new Map<string, string[]>();
		const on = views.get(view) ?? [];
		views.set(view, on.includes(caption) ? on.filter((other) => other !== caption) : [...on, caption]);
		this.places.set(key, views);
	}
}
