import { afterMove, names, placeKey, placeOf, shows, type Place } from './place-key';

/** The version of the layout of the switch document, as written today. */
const VERSION = 1;

/**
 * The switch document: everything a device keeps about which quick filters are switched on, in
 * one piece, so that all of it can be reached at once. Its layout has a version of its own.
 */
export interface SwitchDocument {
	version: typeof VERSION;
	/** By the key of the place, then by the name of the view: the captions switched on there, in the order they were switched on. */
	places: Record<string, Record<string, string[]>>;
}

/** Where a device keeps the switch document for a vault, between one run of Obsidian and the next. */
export interface SwitchStorage {
	/** What is kept right now: whatever was last written, by this version of the plugin or another, or nothing. */
	read(): unknown;
	write(document: SwitchDocument): void;
}

/** By the key of the place, then by the name of the view: the captions that are switched on. */
type Switches = Map<string, Map<string, string[]>>;

/**
 * Which quick filters are switched on: for each place, and each view by name in that place, the
 * captions. It is kept on the device, so it is there again after Obsidian is restarted. Nothing is
 * held here in between: every question is answered from what the device keeps right now. Nothing
 * here belongs to a pane: every tab that shows the same view of the same place is answered alike.
 */
export class SwitchStore {
	constructor(private readonly storage: SwitchStorage) {}

	/** The captions of the quick filters switched on in a view of a place, in the order they were switched on. */
	switchedOn(place: Place, view: string): string[] {
		return switchesIn(this.storage.read()).get(placeKey(place))?.get(view) ?? [];
	}

	/** Switches a quick filter on in a view of a place when it is off there, and off when it is on. */
	flip(place: Place, view: string, caption: string): void {
		const switches = switchesIn(this.storage.read());
		const key = placeKey(place);
		const views = switches.get(key) ?? new Map<string, string[]>();
		const on = views.get(view) ?? [];
		views.set(view, on.includes(caption) ? on.filter((other) => other !== caption) : [...on, caption]);
		switches.set(key, views);
		this.storage.write(documentOf(switches));
	}

	/** Switches a quick filter on in a view of a place, after the ones that are on there. One that is on stays as it is. */
	switchOn(place: Place, view: string, caption: string): void {
		if (!this.switchedOn(place, view).includes(caption)) {
			this.flip(place, view, caption);
		}
	}

	/**
	 * Forgets, for a view of a place, every switch whose quick filter is not among the captions
	 * given: the ones the view offers now. A switch forgotten this way stays off when its quick
	 * filter is offered again.
	 */
	keepOnly(place: Place, view: string, offered: string[]): void {
		const switches = switchesIn(this.storage.read());
		const views = switches.get(placeKey(place));
		const on = views?.get(view) ?? [];
		const stillOffered = on.filter((caption) => offered.includes(caption));
		if (views && stillOffered.length < on.length) {
			views.set(view, stillOffered);
			this.storage.write(documentOf(switches));
		}
	}

	/**
	 * Has the switches of every place that names a file go with the file when it is renamed or
	 * moved: they are kept under its new path, in place of anything still kept there.
	 */
	moved(from: string, to: string): void {
		const switches = switchesIn(this.storage.read());
		let changed = false;
		for (const [key, views] of Array.from(switches)) {
			const place = placeOf(key);
			const newKey = place ? placeKey(afterMove(place, from, to)) : key;
			if (newKey !== key) {
				switches.delete(key);
				switches.set(newKey, views);
				changed = true;
			}
		}
		if (changed) {
			this.storage.write(documentOf(switches));
		}
	}

	/**
	 * Has the switches of a quick filter go with it when it is renamed in its base, known by its key
	 * (`baseKeyOf`): in every view of every place that shows that base, in a tab or embedded in a
	 * note, or the one place of a base written in a note, the switch is
	 * kept under the new caption, in the place the old one had among the ones that are on.
	 */
	renamed(base: string, from: string, to: string): void {
		this.changeIn(base, (on) => (on.includes(from) ? unique(on.map((caption) => (caption === from ? to : caption))) : on));
	}

	/**
	 * Forgets the switches of a quick filter that is deleted from its base, known by its key: in every
	 * view of every place that shows that base, in a tab or embedded in a note. A quick filter the
	 * base defines later with the same caption starts switched off.
	 */
	forgotten(base: string, caption: string): void {
		this.changeIn(base, (on) => (on.includes(caption) ? on.filter((other) => other !== caption) : on));
	}

	/**
	 * Forgets the switches of a quick filter that a view of a base no longer offers: in that view of
	 * every place that shows the base, in a tab or embedded in a note, including the ones that are not
	 * shown right now. The other views of the base keep theirs. When the view offers the quick filter
	 * again, it starts switched off.
	 */
	removedFromView(base: string, view: string, caption: string): void {
		this.changeIn(base, (on, inView) => (inView === view && on.includes(caption) ? on.filter((other) => other !== caption) : on));
	}

	/** A newly added view may still have stale switches in closed embeds. */
	reassigned(base: string, caption: string, before: string[], after: string[]): void {
		const had = new Set(before);
		const has = new Set(after);
		this.changeIn(base, (on, view) => had.has(view) !== has.has(view) && on.includes(caption)
			? on.filter((other) => other !== caption) : on);
	}

	/** Changes what is kept as on in every view of every place that shows the base of a key, and writes the document when that changed anything. */
	private changeIn(base: string, change: (on: string[], view: string) => string[]): void {
		const switches = switchesIn(this.storage.read());
		let changed = false;
		for (const [key, views] of switches) {
			const place = placeOf(key);
			if (!place || !shows(place, base)) {
				continue;
			}
			for (const [view, on] of views) {
				const now = change(on, view);
				if (now !== on) {
					views.set(view, now);
					changed = true;
				}
			}
		}
		if (changed) {
			this.storage.write(documentOf(switches));
		}
	}

	/** Forgets the switches of every place that is known by a file, once the file is deleted. */
	deleted(path: string): void {
		const switches = switchesIn(this.storage.read());
		let changed = false;
		for (const key of Array.from(switches.keys())) {
			const place = placeOf(key);
			if (place && names(place, path)) {
				switches.delete(key);
				changed = true;
			}
		}
		if (changed) {
			this.storage.write(documentOf(switches));
		}
	}
}

/**
 * The switches a device keeps, read from whatever it holds. Something that is not a switch
 * document of this version counts as no switches, and so does every part of a document that is
 * not what it should be: nothing a device holds can keep a view from being shown.
 */
function switchesIn(kept: unknown): Switches {
	const switches: Switches = new Map();
	const { version, places } = mapOf(kept);
	if (version !== VERSION) {
		return switches;
	}
	for (const [place, keptViews] of Object.entries(mapOf(places))) {
		const views = new Map<string, string[]>();
		for (const [view, captions] of Object.entries(mapOf(keptViews))) {
			if (Array.isArray(captions)) {
				views.set(
					view,
					captions.filter((caption): caption is string => typeof caption === 'string'),
				);
			}
		}
		switches.set(place, views);
	}
	return switches;
}

/** Captions, each once, where it came first. */
function unique(captions: string[]): string[] {
	return captions.filter((caption, at) => captions.indexOf(caption) === at);
}

/** The switches as the document a device keeps. A view may have any name, so none is set as a property by assignment. */
function documentOf(switches: Switches): SwitchDocument {
	const places = Array.from(switches, ([place, views]) => [place, Object.fromEntries(views)] as const);
	return { version: VERSION, places: Object.fromEntries(places) };
}

/** Something a device kept, as a map of keys to values; empty when it is not a map. */
function mapOf(value: unknown): Record<string, unknown> {
	return typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
