/**
 * A place a base is shown at. Whatever is kept by place is the same wherever that place is on
 * screen: in two tabs of one base, or in two embeds of one base in one note.
 */
export type Place =
	/** A base in a tab of its own, known by the path of the base file. */
	| { kind: 'tab'; base: string }
	/** A base embedded in a note, known by the path of the note and the path of the base file. */
	| { kind: 'embed'; note: string; base: string }
	/** A base written in a note, known by the path of the note and which of the bases written there it is, counted from 0. */
	| { kind: 'written'; note: string; block: number };

/**
 * The text that stands for a place wherever something is kept by place: equal for the same place,
 * different for any other. It is a list written as JSON, so that no path can be mistaken for part
 * of another, and so that the kind and the paths can be read back from it.
 */
export function placeKey(place: Place): string {
	switch (place.kind) {
		case 'tab':
			return JSON.stringify(['tab', place.base]);
		case 'embed':
			return JSON.stringify(['embed', place.note, place.base]);
		case 'written':
			return JSON.stringify(['written', place.note, place.block]);
	}
}

/** The place a key stands for; null for a text that is not the key of a place. */
export function placeOf(key: string): Place | null {
	let parts: unknown;
	try {
		parts = JSON.parse(key);
	} catch {
		return null;
	}
	if (!Array.isArray(parts)) {
		return null;
	}
	const [kind, first, second] = parts as unknown[];
	if (kind === 'tab' && typeof first === 'string') {
		return { kind, base: first };
	}
	if (kind === 'embed' && typeof first === 'string' && typeof second === 'string') {
		return { kind, note: first, base: second };
	}
	if (kind === 'written' && typeof first === 'string' && typeof second === 'number') {
		return { kind, note: first, block: second };
	}
	return null;
}

/**
 * A place as it is known once a file was renamed or moved: where it named the file by its old
 * path, as its base or as the note that holds it, it names it by the new one.
 */
export function afterMove(place: Place, from: string, to: string): Place {
	const moved = (path: string): string => (path === from ? to : path);
	switch (place.kind) {
		case 'tab':
			return { ...place, base: moved(place.base) };
		case 'embed':
			return { ...place, note: moved(place.note), base: moved(place.base) };
		case 'written':
			return { ...place, note: moved(place.note) };
	}
}

/** Whether a place is known by a file: as its base, or as the note that holds it. */
export function names(place: Place, path: string): boolean {
	switch (place.kind) {
		case 'tab':
			return place.base === path;
		case 'embed':
			return place.note === path || place.base === path;
		case 'written':
			return place.note === path;
	}
}

/**
 * The key of the base a place shows, the same for every place that shows it: the path of its file,
 * for a base in a tab of its own or embedded in a note; for a base written in a note, which has no
 * file and no other place, the key of its place.
 */
export function baseKeyOf(place: Place): string {
	return place.kind === 'written' ? placeKey(place) : place.base;
}

/** Whether a place shows the base of a key: a base file, in a tab of its own or embedded in a note, or a base written in a note. */
export function shows(place: Place, base: string): boolean {
	return baseKeyOf(place) === base;
}
